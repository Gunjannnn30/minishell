#include "minishell/shell.hpp"

#include <gtest/gtest.h>

#include <filesystem>
#include <fstream>
#include <unistd.h>

using minishell::Shell;

namespace {

std::string read_file(const std::filesystem::path& p) {
    std::ifstream in(p);
    return std::string(std::istreambuf_iterator<char>(in), std::istreambuf_iterator<char>());
}

} // namespace

TEST(RedirectionTest, TruncateAppendAndStdin) {
    const auto dir = std::filesystem::temp_directory_path() /
                     ("minishell_redir_" + std::to_string(::getpid()));
    std::filesystem::create_directories(dir);
    const auto out_file = dir / "output.txt";
    const auto in_file = dir / "input.txt";
    const auto sorted_file = dir / "sorted.txt";

    Shell shell;
    EXPECT_EQ(shell.execute("echo hello > " + out_file.string()), 0);
    EXPECT_EQ(read_file(out_file), "hello\n");

    EXPECT_EQ(shell.execute("echo world >> " + out_file.string()), 0);
    EXPECT_EQ(read_file(out_file), "hello\nworld\n");

    {
        std::ofstream in(in_file);
        in << "banana\napple\ncherry\n";
    }
    EXPECT_EQ(shell.execute("sort < " + in_file.string() + " > " + sorted_file.string()), 0);
    EXPECT_EQ(read_file(sorted_file), "apple\nbanana\ncherry\n");

    std::filesystem::remove_all(dir);
}

TEST(RedirectionTest, StderrRedirection) {
    const auto dir = std::filesystem::temp_directory_path() /
                     ("minishell_stderr_" + std::to_string(::getpid()));
    std::filesystem::create_directories(dir);
    const auto err_file = dir / "errors.txt";

    Shell shell;
    const int status =
        shell.execute("ls " + (dir / "definitely_missing").string() + " 2> " + err_file.string());
    EXPECT_NE(status, 0);
    EXPECT_FALSE(read_file(err_file).empty());

    std::filesystem::remove_all(dir);
}
