#include "minishell/lexer.hpp"

#include <gtest/gtest.h>

using minishell::Lexer;
using minishell::TokenKind;

TEST(LexerTest, EmptyAndWhitespaceInput) {
    EXPECT_TRUE(Lexer::tokenize("").tokens.empty());
    EXPECT_TRUE(Lexer::tokenize("   \t  \n ").tokens.empty());
}

TEST(LexerTest, SimpleWordsAndQuotes) {
    auto res = Lexer::tokenize("echo \"Hello   World\" 'literal $HOME' foo\\ bar");
    ASSERT_TRUE(res.ok) << res.error;
    ASSERT_EQ(res.tokens.size(), 4U);
    EXPECT_EQ(res.tokens[0].raw_text(), "echo");
    EXPECT_EQ(res.tokens[1].raw_text(), "Hello   World");
    EXPECT_EQ(res.tokens[2].raw_text(), "literal $HOME");
    EXPECT_FALSE(res.tokens[2].parts[0].expandable);
    EXPECT_EQ(res.tokens[3].raw_text(), "foo bar");
}

TEST(LexerTest, PreservesEmptyQuotedArgument) {
    auto res = Lexer::tokenize("echo \"\" ''");
    ASSERT_TRUE(res.ok);
    ASSERT_EQ(res.tokens.size(), 3U);
    EXPECT_EQ(res.tokens[1].raw_text(), "");
    EXPECT_EQ(res.tokens[2].raw_text(), "");
}

TEST(LexerTest, OperatorsAndStderrRedirection) {
    auto res = Lexer::tokenize("ls missing 2> err.txt | cat >> out.txt &");
    ASSERT_TRUE(res.ok) << res.error;
    ASSERT_EQ(res.tokens.size(), 9U);
    EXPECT_EQ(res.tokens[2].kind, TokenKind::RedirectErr);
    EXPECT_EQ(res.tokens[4].kind, TokenKind::Pipe);
    EXPECT_EQ(res.tokens[6].kind, TokenKind::RedirectOutAppend);
    EXPECT_EQ(res.tokens[8].kind, TokenKind::Background);
}

TEST(LexerTest, EmbeddedDigitBeforeRedirectIsWordThenRedirect) {
    auto res = Lexer::tokenize("echo foo2>bar.txt");
    ASSERT_TRUE(res.ok);
    ASSERT_EQ(res.tokens.size(), 4U);
    EXPECT_EQ(res.tokens[1].raw_text(), "foo2");
    EXPECT_EQ(res.tokens[2].kind, TokenKind::RedirectOut);
    EXPECT_EQ(res.tokens[3].raw_text(), "bar.txt");
}

TEST(LexerTest, UnterminatedQuotesAndTrailingBackslash) {
    EXPECT_FALSE(Lexer::tokenize("echo 'oops").ok);
    EXPECT_FALSE(Lexer::tokenize("echo \"oops").ok);
    EXPECT_FALSE(Lexer::tokenize("echo oops\\").ok);
}

TEST(LexerTest, CommentsAreIgnored) {
    auto res = Lexer::tokenize("echo hi # trailing comment");
    ASSERT_TRUE(res.ok);
    ASSERT_EQ(res.tokens.size(), 2U);
    EXPECT_EQ(res.tokens[0].raw_text(), "echo");
    EXPECT_EQ(res.tokens[1].raw_text(), "hi");
}
