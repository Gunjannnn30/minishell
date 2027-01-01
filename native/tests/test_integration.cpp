#include "minishell/fd.hpp"
#include "minishell/jobs.hpp"

#include <gtest/gtest.h>
#include <sys/wait.h>
#include <unistd.h>

#include <array>
#include <string>

namespace {

struct CommandOutput {
    int exit_code = -1;
    std::string stdout_text;
};

CommandOutput run_minishell_with_stdin(const std::string& script) {
    int in_pipe[2] = {-1, -1};
    int out_pipe[2] = {-1, -1};
    EXPECT_EQ(::pipe(in_pipe), 0);
    EXPECT_EQ(::pipe(out_pipe), 0);

    const pid_t pid = ::fork();
    EXPECT_GE(pid, 0);
    if (pid == 0) {
        ::dup2(in_pipe[0], STDIN_FILENO);
        ::dup2(out_pipe[1], STDOUT_FILENO);
        ::close(in_pipe[0]);
        ::close(in_pipe[1]);
        ::close(out_pipe[0]);
        ::close(out_pipe[1]);
        ::execl(MINISHELL_BINARY_PATH, MINISHELL_BINARY_PATH, nullptr);
        ::_exit(127);
    }

    minishell::UniqueFd write_in(in_pipe[1]);
    minishell::UniqueFd read_out(out_pipe[0]);
    ::close(in_pipe[0]);
    ::close(out_pipe[1]);

    const ssize_t wrote = ::write(write_in.get(), script.data(), script.size());
    EXPECT_EQ(wrote, static_cast<ssize_t>(script.size()));
    write_in.reset(); // signal EOF

    std::string output;
    std::array<char, 4096> buf{};
    while (true) {
        const ssize_t n = ::read(read_out.get(), buf.data(), buf.size());
        if (n <= 0) {
            break;
        }
        output.append(buf.data(), static_cast<std::size_t>(n));
    }

    int raw_status = 0;
    EXPECT_EQ(minishell::waitpid_retry(pid, &raw_status, 0), pid);
    return {minishell::decode_wait_status(raw_status), output};
}

} // namespace

TEST(IntegrationTest, RunsInteractiveSessionOverPipeAndExitsCleanly) {
    const auto res = run_minishell_with_stdin(
        "export PROJECT=MiniShell\n"
        "echo $PROJECT\n"
        "printf 'c\\na\\nb\\n' | sort | tr '\\n' ' '\n"
        "echo ''\n"
        "exit 0\n");
    EXPECT_EQ(res.exit_code, 0);
    EXPECT_NE(res.stdout_text.find("MiniShell\n"), std::string::npos);
    EXPECT_NE(res.stdout_text.find("a b c "), std::string::npos);
}

TEST(IntegrationTest, HandlesBackgroundJobAndCleanReap) {
    const auto res = run_minishell_with_stdin(
        "echo bg-ready &\n"
        "sleep 0.1\n"
        "jobs\n"
        "exit 0\n");
    EXPECT_EQ(res.exit_code, 0);
    EXPECT_NE(res.stdout_text.find("[1]"), std::string::npos);
    EXPECT_NE(res.stdout_text.find("bg-ready"), std::string::npos);
}
