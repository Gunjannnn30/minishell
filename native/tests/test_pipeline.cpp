#include "minishell/shell.hpp"

#include <gtest/gtest.h>

#include <filesystem>
#include <fstream>
#include <unistd.h>

using minishell::Shell;

TEST(PipelineTest, TwoAndThreeStagePipelines) {
    const auto dir = std::filesystem::temp_directory_path() /
                     ("minishell_pipe_" + std::to_string(::getpid()));
    std::filesystem::create_directories(dir);
    const auto notes = dir / "notes.txt";
    const auto out_two = dir / "two.txt";
    const auto out_three = dir / "three.txt";

    {
        std::ofstream f(notes);
        f << "zeta\nalpha\nalpha\nbeta\n";
    }

    Shell shell;
    EXPECT_EQ(shell.execute("printf hello | wc -c > " + out_two.string()), 0);
    {
        std::ifstream f(out_two);
        std::string content;
        std::getline(f, content);
        EXPECT_NE(content.find('5'), std::string::npos);
    }

    EXPECT_EQ(shell.execute("cat " + notes.string() + " | sort | uniq > " + out_three.string()), 0);
    {
        std::ifstream f(out_three);
        std::string all((std::istreambuf_iterator<char>(f)), std::istreambuf_iterator<char>());
        EXPECT_EQ(all, "alpha\nbeta\nzeta\n");
    }

    std::filesystem::remove_all(dir);
}
