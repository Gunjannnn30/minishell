#include "minishell/environment.hpp"
#include "minishell/lexer.hpp"

#include <gtest/gtest.h>

using minishell::Environment;
using minishell::Lexer;

TEST(EnvironmentTest, ValidNames) {
    EXPECT_TRUE(Environment::is_valid_name("PROJECT_NAME"));
    EXPECT_TRUE(Environment::is_valid_name("_tmp2"));
    EXPECT_FALSE(Environment::is_valid_name(""));
    EXPECT_FALSE(Environment::is_valid_name("2FAST"));
    EXPECT_FALSE(Environment::is_valid_name("BAD-NAME"));
}

TEST(EnvironmentTest, SetGetUnset) {
    Environment env;
    env.load_from_pairs({});
    EXPECT_TRUE(env.set("PROJECT_NAME", "MiniShell"));
    EXPECT_EQ(env.get("PROJECT_NAME"), "MiniShell");
    EXPECT_TRUE(env.unset("PROJECT_NAME"));
    EXPECT_FALSE(env.get("PROJECT_NAME").has_value());
}

TEST(EnvironmentTest, QuotingAndExpansionInteractions) {
    Environment env;
    env.load_from_pairs({"NAME=Gunjan", "PREFIX=mini"});

    auto lex1 = Lexer::tokenize("echo \"$NAME\" '$NAME' ${PREFIX}shell $? \\$NAME");
    ASSERT_TRUE(lex1.ok);
    EXPECT_EQ(env.expand_word(lex1.tokens[1].parts, 7), "Gunjan");
    EXPECT_EQ(env.expand_word(lex1.tokens[2].parts, 7), "$NAME");
    EXPECT_EQ(env.expand_word(lex1.tokens[3].parts, 7), "minishell");
    EXPECT_EQ(env.expand_word(lex1.tokens[4].parts, 7), "7");
    EXPECT_EQ(env.expand_word(lex1.tokens[5].parts, 7), "$NAME");
}

TEST(EnvironmentTest, MixedQuotesInSingleToken) {
    Environment env;
    env.load_from_pairs({"USER=dev"});
    auto lex = Lexer::tokenize("pre\"$USER\"'$USER'post");
    ASSERT_TRUE(lex.ok);
    ASSERT_EQ(lex.tokens.size(), 1U);
    EXPECT_EQ(env.expand_word(lex.tokens[0].parts, 0), "predev$USERpost");
}
