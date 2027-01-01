#include "minishell/lexer.hpp"
#include "minishell/parser.hpp"

#include <gtest/gtest.h>

using minishell::Lexer;
using minishell::Parser;
using minishell::RedirectionKind;

TEST(ParserTest, ParsesMultiStagePipeline) {
    auto lex = Lexer::tokenize("cat notes.txt | sort | uniq");
    ASSERT_TRUE(lex.ok);
    auto parsed = Parser::parse(lex.tokens);
    ASSERT_TRUE(parsed.ok) << parsed.error;
    ASSERT_EQ(parsed.command_list.pipelines.size(), 1U);
    EXPECT_EQ(parsed.command_list.pipelines[0].commands.size(), 3U);
    EXPECT_FALSE(parsed.command_list.pipelines[0].background);
}

TEST(ParserTest, ParsesBackgroundAndRedirections) {
    auto lex = Lexer::tokenize("sleep 1 > out.txt 2>> err.txt < in.txt &");
    ASSERT_TRUE(lex.ok);
    auto parsed = Parser::parse(lex.tokens);
    ASSERT_TRUE(parsed.ok) << parsed.error;
    ASSERT_EQ(parsed.command_list.pipelines.size(), 1U);
    const auto& pl = parsed.command_list.pipelines[0];
    EXPECT_TRUE(pl.background);
    ASSERT_EQ(pl.commands[0].redirections.size(), 3U);
    EXPECT_EQ(pl.commands[0].redirections[0].kind, RedirectionKind::OutTrunc);
    EXPECT_EQ(pl.commands[0].redirections[1].kind, RedirectionKind::ErrAppend);
    EXPECT_EQ(pl.commands[0].redirections[2].kind, RedirectionKind::In);
}

TEST(ParserTest, ParsesSemicolonSeparatedCommands) {
    auto lex = Lexer::tokenize("echo one; echo two;");
    ASSERT_TRUE(lex.ok);
    auto parsed = Parser::parse(lex.tokens);
    ASSERT_TRUE(parsed.ok);
    EXPECT_EQ(parsed.command_list.pipelines.size(), 2U);
}

TEST(ParserTest, RejectsInvalidSyntax) {
    for (const char* bad : {"| ls", "ls |", "ls | | cat", "echo hi >", "sort <", "ls 2>", "&"}) {
        auto lex = Lexer::tokenize(bad);
        ASSERT_TRUE(lex.ok) << bad;
        auto parsed = Parser::parse(lex.tokens);
        EXPECT_FALSE(parsed.ok) << "Expected syntax error for: " << bad;
    }
}
