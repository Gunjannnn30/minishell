#include "minishell/environment.hpp"
#include "minishell/lexer.hpp"
#include "minishell/parser.hpp"

#include <gtest/gtest.h>

#include <fstream>
#include <sstream>
#include <string>

using minishell::Environment;
using minishell::Lexer;
using minishell::Parser;

TEST(SharedFixturesTest, FixtureFileExistsAndMatchesCoreBehavior) {
    const std::string path = std::string(MINISHELL_FIXTURES_DIR) + "/shared_cases.json";
    std::ifstream in(path);
    ASSERT_TRUE(in.is_open()) << "Could not open shared fixtures: " << path;

    std::ostringstream buffer;
    buffer << in.rdbuf();
    const std::string json = buffer.str();
    EXPECT_NE(json.find("double_quotes_preserve_spaces"), std::string::npos);
    EXPECT_NE(json.find("braced_expansion_with_suffix"), std::string::npos);
    EXPECT_NE(json.find("missing_stderr_target"), std::string::npos);

    // Lexer assertions aligned with fixtures/shared_cases.json
    {
        auto r = Lexer::tokenize("echo \"Hello   MiniShell\"");
        ASSERT_TRUE(r.ok);
        ASSERT_EQ(r.tokens.size(), 2U);
        EXPECT_EQ(r.tokens[1].raw_text(), "Hello   MiniShell");
    }
    {
        auto r = Lexer::tokenize("echo '$HOME \"quoted\"'");
        ASSERT_TRUE(r.ok);
        ASSERT_EQ(r.tokens.size(), 2U);
        EXPECT_EQ(r.tokens[1].raw_text(), "$HOME \"quoted\"");
    }
    {
        auto r = Lexer::tokenize("echo hello\\ world \\\"ok\\\"");
        ASSERT_TRUE(r.ok);
        ASSERT_EQ(r.tokens.size(), 3U);
        EXPECT_EQ(r.tokens[1].raw_text(), "hello world");
        EXPECT_EQ(r.tokens[2].raw_text(), "\"ok\"");
    }
    EXPECT_FALSE(Lexer::tokenize("echo 'unterminated").ok);
    EXPECT_FALSE(Lexer::tokenize("echo \"unterminated").ok);
    EXPECT_FALSE(Lexer::tokenize("echo hello\\").ok);

    // Expansion assertions aligned with fixtures/shared_cases.json
    Environment env;
    env.load_from_pairs({"PROJECT_NAME=MiniShell", "NAME=Gunjan", "PREFIX=mini"});
    {
        auto r = Lexer::tokenize("echo $PROJECT_NAME");
        ASSERT_TRUE(r.ok);
        EXPECT_EQ(env.expand_word(r.tokens[1].parts, 0), "MiniShell");
    }
    {
        auto r = Lexer::tokenize("echo \"Hello, $NAME!\"");
        ASSERT_TRUE(r.ok);
        EXPECT_EQ(env.expand_word(r.tokens[1].parts, 0), "Hello, Gunjan!");
    }
    {
        auto r = Lexer::tokenize("echo '$NAME'");
        ASSERT_TRUE(r.ok);
        EXPECT_EQ(env.expand_word(r.tokens[1].parts, 0), "$NAME");
    }
    {
        auto r = Lexer::tokenize("echo ${PREFIX}shell");
        ASSERT_TRUE(r.ok);
        EXPECT_EQ(env.expand_word(r.tokens[1].parts, 0), "minishell");
    }
    {
        auto r = Lexer::tokenize("echo $?");
        ASSERT_TRUE(r.ok);
        EXPECT_EQ(env.expand_word(r.tokens[1].parts, 42), "42");
    }
    {
        auto r = Lexer::tokenize("echo \\$NAME");
        ASSERT_TRUE(r.ok);
        EXPECT_EQ(env.expand_word(r.tokens[1].parts, 0), "$NAME");
    }
    {
        auto r = Lexer::tokenize("echo \"[$NO_SUCH_VAR]\"");
        ASSERT_TRUE(r.ok);
        EXPECT_EQ(env.expand_word(r.tokens[1].parts, 0), "[]");
    }

    // Syntax error assertions aligned with fixtures/shared_cases.json
    for (const char* bad : {"| ls", "ls |", "ls | | cat", "echo hi >", "sort <", "ls 2>"}) {
        auto lex = Lexer::tokenize(bad);
        ASSERT_TRUE(lex.ok);
        EXPECT_FALSE(Parser::parse(lex.tokens).ok) << bad;
    }
}
