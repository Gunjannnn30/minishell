#include "minishell/parser.hpp"

namespace minishell {

namespace {

bool is_redirection(TokenKind kind) {
    return kind == TokenKind::RedirectIn || kind == TokenKind::RedirectOut ||
           kind == TokenKind::RedirectOutAppend || kind == TokenKind::RedirectErr ||
           kind == TokenKind::RedirectErrAppend;
}

RedirectionKind to_redirection_kind(TokenKind kind) {
    switch (kind) {
    case TokenKind::RedirectIn:
        return RedirectionKind::In;
    case TokenKind::RedirectOut:
        return RedirectionKind::OutTrunc;
    case TokenKind::RedirectOutAppend:
        return RedirectionKind::OutAppend;
    case TokenKind::RedirectErr:
        return RedirectionKind::ErrTrunc;
    case TokenKind::RedirectErrAppend:
    default:
        return RedirectionKind::ErrAppend;
    }
}

std::string token_label(const Token& tok) {
    switch (tok.kind) {
    case TokenKind::Pipe:
        return "'|'";
    case TokenKind::RedirectIn:
        return "'<'";
    case TokenKind::RedirectOut:
        return "'>'";
    case TokenKind::RedirectOutAppend:
        return "'>>'";
    case TokenKind::RedirectErr:
        return "'2>'";
    case TokenKind::RedirectErrAppend:
        return "'2>>'";
    case TokenKind::Background:
        return "'&'";
    case TokenKind::Semicolon:
        return "';'";
    case TokenKind::Word:
        return "'" + tok.raw_text() + "'";
    }
    return "token";
}

} // namespace

ParseResult Parser::parse(const std::vector<Token>& tokens) {
    ParseResult result;
    if (tokens.empty()) {
        return result;
    }

    std::size_t i = 0;
    const std::size_t n = tokens.size();

    while (i < n) {
        // Ignore leading/extra semicolons between empty segments.
        if (tokens[i].kind == TokenKind::Semicolon) {
            ++i;
            continue;
        }

        if (tokens[i].kind == TokenKind::Pipe || tokens[i].kind == TokenKind::Background) {
            result.ok = false;
            result.error = "Syntax error near unexpected token " + token_label(tokens[i]);
            result.error_position = tokens[i].position;
            result.command_list.pipelines.clear();
            return result;
        }

        Pipeline pipeline;
        bool expect_command = true;

        while (i < n) {
            const Token& tok = tokens[i];
            if (tok.kind == TokenKind::Semicolon) {
                ++i;
                break;
            }
            if (tok.kind == TokenKind::Background) {
                pipeline.background = true;
                ++i;
                break;
            }

            SimpleCommand cmd;
            while (i < n) {
                const Token& cur = tokens[i];
                if (cur.kind == TokenKind::Word) {
                    cmd.arg_parts.push_back(cur.parts);
                    ++i;
                } else if (is_redirection(cur.kind)) {
                    const TokenKind rkind = cur.kind;
                    const std::size_t rpos = cur.position;
                    ++i;
                    if (i >= n || tokens[i].kind != TokenKind::Word) {
                        result.ok = false;
                        result.error = "Syntax error: expected filename after " + token_label(cur);
                        result.error_position = (i < n) ? tokens[i].position : rpos;
                        result.command_list.pipelines.clear();
                        return result;
                    }
                    Redirection redir;
                    redir.kind = to_redirection_kind(rkind);
                    redir.target_parts = tokens[i].parts;
                    cmd.redirections.push_back(std::move(redir));
                    ++i;
                } else {
                    break;
                }
            }

            if (cmd.arg_parts.empty() && cmd.redirections.empty()) {
                result.ok = false;
                result.error = (i < n) ? ("Syntax error near unexpected token " +
                                          token_label(tokens[i]))
                                       : "Syntax error: unexpected end of input";
                result.error_position = (i < n) ? tokens[i].position : 0;
                result.command_list.pipelines.clear();
                return result;
            }

            pipeline.commands.push_back(std::move(cmd));
            expect_command = false;

            if (i < n && tokens[i].kind == TokenKind::Pipe) {
                const std::size_t pipe_pos = tokens[i].position;
                ++i;
                expect_command = true;
                if (i >= n || tokens[i].kind == TokenKind::Pipe ||
                    tokens[i].kind == TokenKind::Semicolon ||
                    tokens[i].kind == TokenKind::Background) {
                    result.ok = false;
                    result.error = "Syntax error: expected command after '|'";
                    result.error_position = (i < n) ? tokens[i].position : pipe_pos;
                    result.command_list.pipelines.clear();
                    return result;
                }
            } else if (i < n && tokens[i].kind == TokenKind::Background) {
                pipeline.background = true;
                ++i;
                break;
            } else if (i < n && tokens[i].kind == TokenKind::Semicolon) {
                ++i;
                break;
            } else {
                break;
            }
        }

        if (expect_command || pipeline.commands.empty()) {
            result.ok = false;
            result.error = "Syntax error: incomplete pipeline";
            result.command_list.pipelines.clear();
            return result;
        }

        result.command_list.pipelines.push_back(std::move(pipeline));
    }

    return result;
}

} // namespace minishell
