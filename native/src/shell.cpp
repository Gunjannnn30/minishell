#include "minishell/shell.hpp"

#include "minishell/executor.hpp"

#include <csignal>
#include <sys/wait.h>
#include <termios.h>
#include <unistd.h>

#include <cctype>
#include <cerrno>
#include <cstring>
#include <iostream>
#include <sstream>
#include <string>

namespace minishell {

namespace {

volatile sig_atomic_t g_sigint_received = 0;

void handle_sigint(int /*signum*/) { g_sigint_received = 1; }

class RawModeGuard {
public:
    explicit RawModeGuard(int fd) : fd_(fd) {
        if (::tcgetattr(fd_, &original_) != 0) {
            return;
        }
        termios raw = original_;
        raw.c_lflag &= static_cast<tcflag_t>(~(ECHO | ICANON | IEXTEN));
        raw.c_iflag &= static_cast<tcflag_t>(~(IXON | ICRNL));
        raw.c_cc[VMIN] = 1;
        raw.c_cc[VTIME] = 0;
        if (::tcsetattr(fd_, TCSADRAIN, &raw) == 0) {
            active_ = true;
        }
    }

    ~RawModeGuard() {
        if (active_) {
            (void)::tcsetattr(fd_, TCSADRAIN, &original_);
        }
    }

    RawModeGuard(const RawModeGuard&) = delete;
    RawModeGuard& operator=(const RawModeGuard&) = delete;

    [[nodiscard]] bool active() const noexcept { return active_; }

private:
    int fd_;
    termios original_{};
    bool active_ = false;
};

void redraw_line(const std::string& prompt, const std::string& buffer, std::size_t cursor) {
    std::cout << "\r\033[2K" << prompt << buffer;
    if (cursor < buffer.size()) {
        std::cout << "\033[" << (buffer.size() - cursor) << "D";
    }
    std::cout << std::flush;
}

} // namespace

Shell::Shell() {
    env_.load_from_system();
    if (!env_.contains("PWD")) {
        char buf[4096];
        if (::getcwd(buf, sizeof(buf)) != nullptr) {
            env_.set("PWD", buf);
        }
    }
    if (auto hist_size = env_.get("HISTSIZE")) {
        try {
            const int parsed = std::stoi(*hist_size);
            if (parsed > 0) {
                history_.set_max_entries(static_cast<std::size_t>(parsed));
            }
        } catch (...) {
            // Keep default history limit if HISTSIZE is not numeric.
        }
    }
}

void Shell::init_interactive() {
    terminal_fd_ = STDIN_FILENO;
    interactive_ = (::isatty(terminal_fd_) == 1);
    if (!interactive_) {
        return;
    }

    // Wait until we are in the foreground process group.
    while (::tcgetpgrp(terminal_fd_) != (shell_pgid_ = ::getpgrp())) {
        ::kill(-shell_pgid_, SIGTTIN);
    }

    // Ignore interactive job-control signals in the shell process itself;
    // child processes restore SIG_DFL before exec.
    ::signal(SIGQUIT, SIG_IGN);
    ::signal(SIGTSTP, SIG_IGN);
    ::signal(SIGTTIN, SIG_IGN);
    ::signal(SIGTTOU, SIG_IGN);

    struct sigaction sa{};
    sa.sa_handler = handle_sigint;
    sigemptyset(&sa.sa_mask);
    sa.sa_flags = 0; // Do not restart read() so Ctrl+C cancels input cleanly.
    ::sigaction(SIGINT, &sa, nullptr);

    shell_pgid_ = ::getpid();
    if (::setpgid(shell_pgid_, shell_pgid_) < 0 && errno != EACCES && errno != EPERM) {
        std::cerr << "minishell: warning: failed to set shell process group\n";
    }
    (void)::tcsetpgrp(terminal_fd_, shell_pgid_);

    history_.load();
}

std::string Shell::format_prompt() const {
    return "minishell> ";
}

void Shell::print_job_notifications() {
    const auto notes = jobs_.reap_background();
    for (const auto& note : notes) {
        std::cout << note << '\n';
    }
}

bool Shell::read_line_interactive(const std::string& prompt, std::string& out_line) {
    out_line.clear();
    RawModeGuard raw(terminal_fd_);
    if (!raw.active()) {
        std::cout << prompt << std::flush;
        return static_cast<bool>(std::getline(std::cin, out_line));
    }

    std::cout << prompt << std::flush;
    std::string buffer;
    std::string saved_current;
    std::size_t cursor = 0;
    const auto& hist = history_.entries();
    std::size_t hist_pos = hist.size();

    while (true) {
        char ch = 0;
        const ssize_t rc = ::read(terminal_fd_, &ch, 1);
        if (rc == 0) {
            if (buffer.empty()) {
                std::cout << '\n';
                return false;
            }
            out_line = buffer;
            std::cout << '\n';
            return true;
        }
        if (rc < 0) {
            if (errno == EINTR) {
                if (g_sigint_received != 0) {
                    g_sigint_received = 0;
                    std::cout << "^C\n";
                    out_line.clear();
                    return true;
                }
                continue;
            }
            return false;
        }

        if (ch == '\r' || ch == '\n') {
            std::cout << '\n' << std::flush;
            out_line = buffer;
            return true;
        }
        if (ch == 3) { // Ctrl+C
            std::cout << "^C\n" << std::flush;
            out_line.clear();
            return true;
        }
        if (ch == 4) { // Ctrl+D
            if (buffer.empty()) {
                std::cout << '\n' << std::flush;
                return false;
            }
            if (cursor < buffer.size()) {
                buffer.erase(cursor, 1);
                redraw_line(prompt, buffer, cursor);
            }
            continue;
        }
        if (ch == 12) { // Ctrl+L
            std::cout << "\033[2J\033[H";
            redraw_line(prompt, buffer, cursor);
            continue;
        }
        if (ch == 1) { // Ctrl+A (Home)
            cursor = 0;
            redraw_line(prompt, buffer, cursor);
            continue;
        }
        if (ch == 5) { // Ctrl+E (End)
            cursor = buffer.size();
            redraw_line(prompt, buffer, cursor);
            continue;
        }
        if (ch == 18) { // Ctrl+R (reverse history search)
            std::string query;
            std::string matched;
            while (true) {
                std::ostringstream rp;
                rp << "(reverse-i-search)`" << query << "': " << matched;
                redraw_line("", rp.str(), rp.str().size());
                char sc = 0;
                const ssize_t sr = ::read(terminal_fd_, &sc, 1);
                if (sr <= 0 || sc == 3 || sc == 27) {
                    redraw_line(prompt, buffer, cursor);
                    break;
                }
                if (sc == '\r' || sc == '\n') {
                    if (!matched.empty()) {
                        buffer = matched;
                        cursor = buffer.size();
                    }
                    redraw_line(prompt, buffer, cursor);
                    break;
                }
                if (sc == 127 || sc == 8) {
                    if (!query.empty()) {
                        query.pop_back();
                    }
                } else if (std::isprint(static_cast<unsigned char>(sc)) != 0) {
                    query.push_back(sc);
                }
                if (!query.empty() && !hist.empty()) {
                    if (auto found = history_.search_reverse(query, hist.size() - 1)) {
                        matched = hist[*found];
                    } else {
                        matched.clear();
                    }
                } else {
                    matched.clear();
                }
            }
            continue;
        }
        if (ch == 127 || ch == 8) { // Backspace
            if (cursor > 0) {
                buffer.erase(cursor - 1, 1);
                --cursor;
                redraw_line(prompt, buffer, cursor);
            }
            continue;
        }
        if (ch == 27) { // Escape sequence (arrows / Home / End / Delete)
            char seq[2] = {0, 0};
            if (::read(terminal_fd_, &seq[0], 1) != 1 || ::read(terminal_fd_, &seq[1], 1) != 1) {
                continue;
            }
            if (seq[0] == '[') {
                if (seq[1] == 'A' && !hist.empty()) { // Up
                    if (hist_pos == hist.size()) {
                        saved_current = buffer;
                    }
                    if (hist_pos > 0) {
                        --hist_pos;
                        buffer = hist[hist_pos];
                        cursor = buffer.size();
                        redraw_line(prompt, buffer, cursor);
                    }
                } else if (seq[1] == 'B' && !hist.empty()) { // Down
                    if (hist_pos < hist.size()) {
                        ++hist_pos;
                        buffer = (hist_pos == hist.size()) ? saved_current : hist[hist_pos];
                        cursor = buffer.size();
                        redraw_line(prompt, buffer, cursor);
                    }
                } else if (seq[1] == 'C') { // Right
                    if (cursor < buffer.size()) {
                        ++cursor;
                        redraw_line(prompt, buffer, cursor);
                    }
                } else if (seq[1] == 'D') { // Left
                    if (cursor > 0) {
                        --cursor;
                        redraw_line(prompt, buffer, cursor);
                    }
                } else if (seq[1] == 'H') { // Home
                    cursor = 0;
                    redraw_line(prompt, buffer, cursor);
                } else if (seq[1] == 'F') { // End
                    cursor = buffer.size();
                    redraw_line(prompt, buffer, cursor);
                } else if (seq[1] == '3') { // Delete: ESC [ 3 ~
                    char tilde = 0;
                    if (::read(terminal_fd_, &tilde, 1) == 1 && tilde == '~' &&
                        cursor < buffer.size()) {
                        buffer.erase(cursor, 1);
                        redraw_line(prompt, buffer, cursor);
                    }
                }
            }
            continue;
        }
        if (std::isprint(static_cast<unsigned char>(ch)) != 0 || ch == '\t') {
            buffer.insert(cursor, 1, ch);
            ++cursor;
            redraw_line(prompt, buffer, cursor);
        }
    }
}

int Shell::execute(std::string_view line) {
    return Executor::execute_line(line, *this);
}

int Shell::run_command_string(std::string_view command) {
    const int status = execute(command);
    last_status_ = status;
    return should_exit_ ? exit_code_ : status;
}

int Shell::run_interactive() {
    init_interactive();

    std::string line;
    while (!should_exit_) {
        print_job_notifications();

        bool ok = false;
        if (interactive_) {
            ok = read_line_interactive(format_prompt(), line);
        } else {
            ok = static_cast<bool>(std::getline(std::cin, line));
        }
        if (!ok) {
            break;
        }

        if (line.empty()) {
            continue;
        }

        history_.add(line);
        last_status_ = execute(line);
    }

    if (interactive_) {
        history_.save();
    }
    return should_exit_ ? exit_code_ : last_status_;
}

int Shell::bring_job_to_foreground(int job_id) {
    Job* job = jobs_.find_by_id(job_id);
    if (job == nullptr) {
        std::cerr << "fg: %" << job_id << ": no such job\n";
        return 1;
    }

    std::cout << job->command << '\n';
    const pid_t pgid = job->pgid;
    const std::vector<pid_t> pids = job->pids;

    if (interactive_ && terminal_fd_ >= 0) {
        (void)::tcsetpgrp(terminal_fd_, pgid);
    }

    if (::kill(-pgid, SIGCONT) < 0) {
        std::cerr << "fg: failed to continue job: " << std::strerror(errno) << '\n';
        if (interactive_ && terminal_fd_ >= 0) {
            (void)::tcsetpgrp(terminal_fd_, shell_pgid_);
        }
        return 1;
    }

    job->state = JobState::Running;
    int status = 0;
    bool stopped = false;

    for (pid_t pid : pids) {
        if (pid <= 0) {
            continue;
        }
        int raw = 0;
        const pid_t rc = waitpid_retry(pid, &raw, WUNTRACED);
        if (rc == pid) {
            if (WIFSTOPPED(raw)) {
                stopped = true;
            }
            status = decode_wait_status(raw);
        }
    }

    if (interactive_ && terminal_fd_ >= 0) {
        (void)::tcsetpgrp(terminal_fd_, shell_pgid_);
    }

    if (stopped) {
        jobs_.mark_job_state(job_id, JobState::Stopped, status);
    } else {
        job->state = JobState::Done;
        job->notified_done = true;
        jobs_.prune_done();
    }

    return status;
}

int Shell::continue_job_in_background(int job_id) {
    Job* job = jobs_.find_by_id(job_id);
    if (job == nullptr) {
        std::cerr << "bg: %" << job_id << ": no such job\n";
        return 1;
    }

    if (::kill(-job->pgid, SIGCONT) < 0) {
        std::cerr << "bg: failed to continue job: " << std::strerror(errno) << '\n';
        return 1;
    }

    job->state = JobState::Running;
    std::cout << "[" << job->id << "]  " << job->command << " &\n";
    return 0;
}

} // namespace minishell
