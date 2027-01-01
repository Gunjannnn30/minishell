#include "minishell/history.hpp"

#include <gtest/gtest.h>
#include <sys/stat.h>

#include <filesystem>
#include <unistd.h>

using minishell::History;

TEST(HistoryTest, RespectsLimitAndDeduplicatesConsecutive) {
    History hist(3, "/tmp/unused_minishell_hist_test");
    EXPECT_TRUE(hist.add("pwd"));
    EXPECT_FALSE(hist.add("pwd"));
    EXPECT_TRUE(hist.add("ls"));
    EXPECT_TRUE(hist.add("echo hi"));
    EXPECT_TRUE(hist.add("whoami"));
    ASSERT_EQ(hist.entries().size(), 3U);
    EXPECT_EQ(hist.entries()[0], "ls");
    EXPECT_EQ(hist.entries()[2], "whoami");
}

TEST(HistoryTest, SkipsSensitiveAndLeadingSpaceEntries) {
    History hist(10, "/tmp/unused_minishell_hist_test");
    EXPECT_FALSE(hist.add(" secret_command"));
    EXPECT_FALSE(hist.add("export API_KEY=12345"));
    EXPECT_FALSE(hist.add("export PASSWORD=hunter2"));
    EXPECT_FALSE(hist.add("TOKEN=abc"));
    EXPECT_TRUE(hist.add("echo public"));
    EXPECT_EQ(hist.entries().size(), 1U);
}

TEST(HistoryTest, ReverseSearchFindsLatestMatch) {
    History hist(10, "/tmp/unused_minishell_hist_test");
    hist.add("ls -la");
    hist.add("echo hello");
    hist.add("ls src");
    auto idx = hist.search_reverse("ls", hist.entries().size() - 1);
    ASSERT_TRUE(idx.has_value());
    EXPECT_EQ(*idx, 2U);
}

TEST(HistoryTest, PersistsWithStrictPermissions) {
    const auto tmp = std::filesystem::temp_directory_path() /
                     ("minishell_hist_" + std::to_string(::getpid()));
    History writer(10, tmp.string());
    writer.add("pwd");
    writer.add("echo persisted");
    ASSERT_TRUE(writer.save());

    struct stat st{};
    ASSERT_EQ(::stat(tmp.c_str(), &st), 0);
    EXPECT_EQ(st.st_mode & 0777, 0600);

    History reader(10, tmp.string());
    ASSERT_TRUE(reader.load());
    ASSERT_EQ(reader.entries().size(), 2U);
    EXPECT_EQ(reader.entries()[1], "echo persisted");

    std::filesystem::remove(tmp);
}
