#pragma once

#include <string>
#include <vector>

namespace minishell {

// A single contiguous piece of a word token.
// Tracking expandability per part avoids sentinel characters and faithfully
// handles mixed quoting such as prefix"$USER"'$LITERAL'\!.
struct WordPart {
    std::string text;
    bool expandable = true;
};

enum class TokenKind {
    Word,
    Pipe,              // |
    RedirectIn,        // <
    RedirectOut,       // >
    RedirectOutAppend, // >>
    RedirectErr,       // 2>
    RedirectErrAppend, // 2>>
    Background,        // &
    Semicolon,         // ;
};

struct Token {
    TokenKind kind = TokenKind::Word;
    std::vector<WordPart> parts;
    std::size_t position = 0;

    [[nodiscard]] std::string raw_text() const {
        std::string result;
        for (const auto& part : parts) {
            result += part.text;
        }
        return result;
    }
};

enum class RedirectionKind {
    In,        // <
    OutTrunc,  // >
    OutAppend, // >>
    ErrTrunc,  // 2>
    ErrAppend, // 2>>
};

struct Redirection {
    RedirectionKind kind = RedirectionKind::OutTrunc;
    std::vector<WordPart> target_parts;
};

struct SimpleCommand {
    std::vector<std::vector<WordPart>> arg_parts;
    std::vector<Redirection> redirections;
};

struct ExpandedRedirection {
    RedirectionKind kind = RedirectionKind::OutTrunc;
    std::string target;
};

struct ExpandedCommand {
    std::vector<std::string> args;
    std::vector<ExpandedRedirection> redirections;
};

struct Pipeline {
    std::vector<SimpleCommand> commands;
    bool background = false;
};

struct CommandList {
    std::vector<Pipeline> pipelines;
};

} // namespace minishell
