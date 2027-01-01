#include "minishell/pipeline.hpp"

#include "minishell/builtins.hpp"
#include "minishell/fd.hpp"
#include "minishell/jobs.hpp"
#include "minishell/redirection.hpp"
#include "minishell/shell.hpp"

#include <csignal>
#include <sys/wait.h>
#include <unistd.h>

#include <array>
#include <cerrno>
#include <cstring>
#include <iostream>
#include <vector>

namespace minishell {

namespace {

void reset_child_signals() {
    ::signal(SIGINT, SIG_DFL);
    ::signal(SIGQUIT, SIG_DFL);
    ::signal(SIGTSTP, SIG_DFL);
    ::signal(SIGTTIN, SIG_DFL);
    ::signal(SIGTTOU, SIG_DFL);
}

[[noreturn]] void exec_external(const std::vector<std::string>& args) {
    std::vector<char*> argv;
    argv.reserve(args.size() + 1);
    for (const auto& arg : args) {
        argv.push_back(const_cast<char*>(arg.c_str()));
    }
    argv.push_back(nullptr);

    ::execvp(argv[0], argv.data());
    const int err = errno;
    std::cerr << "minishell: " << args[0] << ": ";
    if (err == ENOENT) {
        std::cerr << "command not found\n";
        ::_exit(127);
    }
    if (err == EACCES) {
        std::cerr << "Permission denied\n";
        ::_exit(126);
    }
    std::cerr << std::strerror(err) << '\n';
    ::_exit(126);
}

void close_all_pipes(std::vector<std::array<UniqueFd, 2>>& pipes) {
    for (auto& p : pipes) {
        p[0].reset();
        p[1].reset();
    }
}

} // namespace

int execute_pipeline(const std::vector<ExpandedCommand>& commands,
                     bool background,
                     std::string raw_command,
                     Shell& shell) {
    if (commands.empty()) {
        return 0;
    }

    const std::size_t count = commands.size();
    std::vector<std::array<UniqueFd, 2>> pipes;
    if (count > 1) {
        pipes.resize(count - 1);
        for (std::size_t i = 0; i + 1 < count; ++i) {
            int raw_pipe[2] = {-1, -1};
            if (::pipe(raw_pipe) != 0) {
                std::cerr << "minishell: pipe failed: " << std::strerror(errno) << '\n';
                return 1;
            }
            pipes[i][0].reset(raw_pipe[0]);
            pipes[i][1].reset(raw_pipe[1]);
        }
    }

    std::vector<pid_t> pids;
    pids.reserve(count);
    pid_t pgid = -1;

    for (std::size_t i = 0; i < count; ++i) {
        // Flush parent buffers before fork so buffered output is never duplicated.
        std::cout << std::flush;
        std::cerr << std::flush;

        const pid_t pid = ::fork();
        if (pid < 0) {
            std::cerr << "minishell: fork failed: " << std::strerror(errno) << '\n';
            close_all_pipes(pipes);
            for (pid_t spawned : pids) {
                int st = 0;
                (void)waitpid_retry(spawned, &st, 0);
            }
            return 1;
        }

        if (pid == 0) {
            // Child process
            const pid_t child_pid = ::getpid();
            const pid_t target_pgid = (pgid == -1) ? child_pid : pgid;
            (void)::setpgid(child_pid, target_pgid);

            if (!background && shell.is_interactive() && shell.terminal_fd() >= 0) {
                (void)::tcsetpgrp(shell.terminal_fd(), target_pgid);
            }

            reset_child_signals();

            if (i > 0) {
                while (::dup2(pipes[i - 1][0].get(), STDIN_FILENO) == -1 && errno == EINTR) {
                }
            }
            if (i + 1 < count) {
                while (::dup2(pipes[i][1].get(), STDOUT_FILENO) == -1 && errno == EINTR) {
                }
            }

            close_all_pipes(pipes);

            const auto& cmd = commands[i];
            if (!apply_redirections(cmd.redirections)) {
                std::cerr << std::flush;
                ::_exit(1);
            }

            if (cmd.args.empty()) {
                ::_exit(0);
            }

            if (Builtins::is_builtin(cmd.args[0])) {
                const BuiltinResult res = Builtins::execute(cmd.args, shell);
                std::cout << std::flush;
                std::cerr << std::flush;
                ::_exit(res.exit_status);
            }

            exec_external(cmd.args);
        }

        // Parent process
        if (pgid == -1) {
            pgid = pid;
        }
        (void)::setpgid(pid, pgid);
        pids.push_back(pid);
    }

    // Parent must close all pipe ends so downstream stages observe EOF.
    close_all_pipes(pipes);

    if (background) {
        const int job_id =
            shell.jobs().add_job(pgid, pids, std::move(raw_command), JobState::Running);
        std::cout << "[" << job_id << "] " << pids.back() << '\n';
        return 0;
    }

    // Hand terminal control to the foreground process group when interactive.
    if (shell.is_interactive() && shell.terminal_fd() >= 0 && pgid > 0) {
        (void)::tcsetpgrp(shell.terminal_fd(), pgid);
    }

    int last_status = 0;
    bool stopped = false;
    for (std::size_t i = 0; i < pids.size(); ++i) {
        int raw_status = 0;
        const pid_t rc = waitpid_retry(pids[i], &raw_status, WUNTRACED);
        if (rc == pids[i]) {
            if (WIFSTOPPED(raw_status)) {
                stopped = true;
                last_status = decode_wait_status(raw_status);
            } else {
                last_status = decode_wait_status(raw_status);
            }
        }
    }

    // Reclaim terminal control for MiniShell.
    if (shell.is_interactive() && shell.terminal_fd() >= 0 && shell.shell_pgid() > 0) {
        (void)::tcsetpgrp(shell.terminal_fd(), shell.shell_pgid());
    }

    if (stopped) {
        const int job_id =
            shell.jobs().add_job(pgid, pids, std::move(raw_command), JobState::Stopped);
        std::cout << "\n[" << job_id << "]  Stopped\t\t"
                  << shell.jobs().find_by_id(job_id)->command << '\n';
    }

    return last_status;
}

} // namespace minishell
