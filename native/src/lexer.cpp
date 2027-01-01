#include "minishell/lexer.hpp"

#include <cctype>

namespace minishell {

namespace {

bool is_whitespace(char ch) {
    return ch == ' ' || ch == '\t' || ch == '\r' || ch == '\n';
}

bool is_operator_start(char ch) {
    return ch == '|' || ch == '<' || ch == '>' || ch == '&' || ch == ';';
}

void append_part(std::vector<WordPart>& parts, std::string_view text, bool expandable) {
    if (text.empty()) {
        return;
    }
    if (!parts.empty() && parts.back().expandable == expandable) {
        parts.back().text.append(text);
    } else {
        parts.push_back(WordPart{std::string(text), expandable});
    }
}

void append_char(std::vector<WordPart>& parts, char ch, bool expandable) {
    if (!parts.empty() && parts.back().expandable == expandable) {
        parts.back().text.push_back(ch);
    } else {
        parts.push_back(WordPart{std::string(1, ch), expandable});
    }
}

} // namespace

LexResult Lexer::tokenize(std::string_view input) {
    LexResult result;
    std::size_t i = 0;
    const std::size_t n = input.size();

    while (i < n) {
        while (i < n && is_whitespace(input[i])) {
            ++i;
        }
        if (i >= n) {
            break;
        }

        const std::size_t token_start = i;
        const char ch = input[i];

        // Comment support: unquoted '#' at the start of a word begins a comment until EOL.
        if (ch == '#') {
            while (i < n && input[i] != '\n') {
                ++i;
            }
            continue;
        }

        // Handle stderr redirection operators: 2> and 2>> when starting an unquoted token.
        if (ch == '2' && i + 1 < n && input[i + 1] == '>') {
            Token tok;
            tok.position = token_start;
            if (i + 2 < n && input[i + 2] == '>') {
                tok.kind = TokenKind::RedirectErrAppend;
                tok.parts.push_back(WordPart{"2>>", false});
                i += 3;
            } else {
                tok.kind = TokenKind::RedirectErr;
                tok.parts.push_back(WordPart{"2>", false});
                i += 2;
            }
            result.tokens.push_back(std::move(tok));
            continue;
        }

        if (is_operator_start(ch)) {
            Token tok;
            tok.position = token_start;
            if (ch == '|') {
                tok.kind = TokenKind::Pipe;
                tok.parts.push_back(WordPart{"|", false});
                ++i;
            } else if (ch == '<') {
                tok.kind = TokenKind::RedirectIn;
                tok.parts.push_back(WordPart{"<", false});
                ++i;
            } else if (ch == '>') {
                if (i + 1 < n && input[i + 1] == '>') {
                    tok.kind = TokenKind::RedirectOutAppend;
                    tok.parts.push_back(WordPart{">>", false});
                    i += 2;
                } else {
                    tok.kind = TokenKind::RedirectOut;
                    tok.parts.push_back(WordPart{">", false});
                    ++i;
                }
            } else if (ch == '&') {
                tok.kind = TokenKind::Background;
                tok.parts.push_back(WordPart{"&", false});
                ++i;
            } else {
                tok.kind = TokenKind::Semicolon;
                tok.parts.push_back(WordPart{";", false});
                ++i;
            }
            result.tokens.push_back(std::move(tok));
            continue;
        }

        Token word;
        word.kind = TokenKind::Word;
        word.position = token_start;
        bool had_quotes = false;

        while (i < n && !is_whitespace(input[i]) && !is_operator_start(input[i])) {
            const char cur = input[i];

            if (cur == '\'') {
                had_quotes = true;
                const std::size_t quote_pos = i;
                ++i;
                const std::size_t content_start = i;
                while (i < n && input[i] != '\'') {
                    ++i;
                }
                if (i >= n) {
                    result.ok = false;
                    result.error = "Unterminated single quote";
                    result.error_position = quote_pos;
                    result.tokens.clear();
                    return result;
                }
                append_part(word.parts, input.substr(content_start, i - content_start), false);
                ++i; // consume closing '\''
            } else if (cur == '"') {
                had_quotes = true;
                const std::size_t quote_pos = i;
                ++i;
                bool closed = false;
                while (i < n) {
                    if (input[i] == '"') {
                        ++i;
                        closed = true;
                        break;
                    }
                    if (input[i] == '\\') {
                        if (i + 1 >= n) {
                            result.ok = false;
                            result.error = "Trailing escape sequence inside double quotes";
                            result.error_position = i;
                            result.tokens.clear();
                            return result;
                        }
                        const char next = input[i + 1];
                        if (next == '"' || next == '\\' || next == '$' || next == '`') {
                            append_char(word.parts, next, false);
                            i += 2;
                        } else if (next == '\n') {
                            i += 2; // line continuation
                        } else {
                            append_char(word.parts, '\\', false);
                            append_char(word.parts, next, false);
                            i += 2;
                        }
                    } else {
                        append_char(word.parts, input[i], true);
                        ++i;
                    }
                }
                if (!closed) {
                    result.ok = false;
                    result.error = "Unterminated double quote";
                    result.error_position = quote_pos;
                    result.tokens.clear();
                    return result;
                }
            } else if (cur == '\\') {
                if (i + 1 >= n) {
                    result.ok = false;
                    result.error = "Trailing escape character at end of input";
                    result.error_position = i;
                    result.tokens.clear();
                    return result;
                }
                const char next = input[i + 1];
                if (next == '\n') {
                    i += 2;
                } else {
                    append_char(word.parts, next, false);
                    i += 2;
                }
            } else {
                append_char(word.parts, cur, true);
                ++i;
            }
        }

        if (had_quotes && word.parts.empty()) {
            // Preserve explicit empty quoted argument like "" or ''.
            word.parts.push_back(WordPart{"", false});
        }
        result.tokens.push_back(std::move(word));
    }

    return result;
}

} // namespace minishell
