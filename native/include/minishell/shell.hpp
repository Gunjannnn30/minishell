#pragma once

#include "minishell/environment.hpp"
#include "minishell/history.hpp"
#include "minishell/jobs.hpp"

#include <sys/types.h>

#include <string>
#include <string_view>

namespace minishell {

class Shell {
public:
    Shell();
    ~Shell() = default;

    Shell(const Shell&) = delete;
    Shell& operator=(const Shell&) = delete;

    // Initialize interactive signal handling and terminal process group if on a tty.
    void init_interactive();

    // Run interactive REPL or read commands from stdin stream.
    int run_interactive();
    int run_command_string(std::string_view command);

    // Execute one parsed line and update last_status_.
    int execute(std::string_view line);

    // Job control helpers used by builtins (fg / bg).
    int bring_job_to_foreground(int job_id);
    int continue_job_in_background(int job_id);

    // Accessors
    [[nodiscard]] Environment& env() noexcept { return env_; }
    [[nodiscard]] const Environment& env() const noexcept { return env_; }

    [[nodiscard]] History& history() noexcept { return history_; }
    [[nodiscard]] const History& history() const noexcept { return history_; }

    [[nodiscard]] JobTable& jobs() noexcept { return jobs_; }
    [[nodiscard]] const JobTable& jobs() const noexcept { return jobs_; }

    [[nodiscard]] int last_status() const noexcept { return last_status_; }
    void set_last_status(int status) noexcept { last_status_ = status; }

    [[nodiscard]] bool should_exit() const noexcept { return should_exit_; }
    void request_exit(int code) noexcept {
        should_exit_ = true;
        exit_code_ = code;
        last_status_ = code;
    }

    [[nodiscard]] int exit_code() const noexcept { return exit_code_; }

    [[nodiscard]] bool is_interactive() const noexcept { return interactive_; }
    [[nodiscard]] pid_t shell_pgid() const noexcept { return shell_pgid_; }
    [[nodiscard]] int terminal_fd() const noexcept { return terminal_fd_; }

    [[nodiscard]] std::string format_prompt() const;

private:
    bool read_line_interactive(const std::string& prompt, std::string& out_line);
    void print_job_notifications();

    Environment env_;
    History history_;
    JobTable jobs_;
    int last_status_ = 0;
    bool should_exit_ = false;
    int exit_code_ = 0;
    bool interactive_ = false;
    pid_t shell_pgid_ = -1;
    int terminal_fd_ = -1;
};

} // namespace minishell
