#include "minishell/shell.hpp"

#include <gtest/gtest.h>

#include <filesystem>
#include <unistd.h>

using minishell::Shell;

TEST(BuiltinsTest, EchoAndExitStatus) {
    Shell shell;
    testing::internal::CaptureStdout();
    EXPECT_EQ(shell.execute("echo Hello World"), 0);
    EXPECT_EQ(testing::internal::GetCapturedStdout(), "Hello World\n");

    testing::internal::CaptureStdout();
    EXPECT_EQ(shell.execute("echo -n no-newline"), 0);
    EXPECT_EQ(testing::internal::GetCapturedStdout(), "no-newline");
}

TEST(BuiltinsTest, CdChangesShellProcessDirectory) {
    const auto original = std::filesystem::current_path();
    const auto tmp = std::filesystem::temp_directory_path() /
                     ("minishell_cd_test_" + std::to_string(::getpid()));
    std::filesystem::create_directories(tmp);

    Shell shell;
    EXPECT_EQ(shell.execute("cd " + tmp.string()), 0);
    EXPECT_EQ(std::filesystem::canonical(std::filesystem::current_path()),
              std::filesystem::canonical(tmp));

    EXPECT_EQ(shell.execute("cd " + original.string()), 0);
    std::filesystem::remove_all(tmp);
}

TEST(BuiltinsTest, ExportAndUnsetAffectShellEnvironment) {
    Shell shell;
    EXPECT_EQ(shell.execute("export MINISHELL_TEST_VAR=HelloMini"), 0);
    EXPECT_EQ(shell.env().get("MINISHELL_TEST_VAR"), "HelloMini");

    testing::internal::CaptureStdout();
    EXPECT_EQ(shell.execute("echo $MINISHELL_TEST_VAR"), 0);
    EXPECT_EQ(testing::internal::GetCapturedStdout(), "HelloMini\n");

    EXPECT_EQ(shell.execute("unset MINISHELL_TEST_VAR"), 0);
    EXPECT_FALSE(shell.env().get("MINISHELL_TEST_VAR").has_value());
}

TEST(BuiltinsTest, HelpListsBuiltins) {
    Shell shell;
    testing::internal::CaptureStdout();
    EXPECT_EQ(shell.execute("help"), 0);
    const std::string out = testing::internal::GetCapturedStdout();
    EXPECT_NE(out.find("cd"), std::string::npos);
    EXPECT_NE(out.find("export"), std::string::npos);
    EXPECT_NE(out.find("jobs"), std::string::npos);
}

TEST(BuiltinsTest, ExitRequestsCleanTermination) {
    Shell shell;
    EXPECT_EQ(shell.execute("exit 42"), 42);
    EXPECT_TRUE(shell.should_exit());
    EXPECT_EQ(shell.exit_code(), 42);
}

TEST(BuiltinsTest, MissingCommandReturns127) {
    Shell shell;
    testing::internal::CaptureStderr();
    EXPECT_EQ(shell.execute("minishell_nonexistent_cmd_xyz"), 127);
    const std::string err = testing::internal::GetCapturedStderr();
    EXPECT_NE(err.find("command not found"), std::string::npos);
}
