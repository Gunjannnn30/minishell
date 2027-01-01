#include "minishell/executor.hpp"

#include "minishell/builtins.hpp"
#include "minishell/fd.hpp"
#include "minishell/lexer.hpp"
#include "minishell/parser.hpp"
#include "minishell/pipeline.hpp"
#include "minishell/redirection.hpp"
#include "minishell/shell.hpp"

#include <unistd.h>

#include <iostream>
#include <vector>

namespace minishell {

int Executor::execute_single_pipeline(const Pipeline& pipeline,
                                      std::string_view raw_line,
                                      Shell& shell) {
    std::vector<ExpandedCommand> expanded;
    expanded.reserve(pipeline.commands.size());
    for (const auto& cmd : pipeline.commands) {
        expanded.push_back(shell.env().expand_command(cmd, shell.last_status()));
    }

    // Run single foreground builtins (or pure redirections) inside the shell process
    // so cd, export, unset, exit, history, fg, bg mutate the shell itself.
    if (!pipeline.background && expanded.size() == 1) {
        const auto& cmd = expanded[0];
        if (cmd.args.empty()) {
            FdGuard in_guard(STDIN_FILENO);
            FdGuard out_guard(STDOUT_FILENO);
            FdGuard err_guard(STDERR_FILENO);
            const bool ok = apply_redirections(cmd.redirections);
            return ok ? 0 : 1;
        }

        if (Builtins::is_builtin(cmd.args[0])) {
            FdGuard in_guard(STDIN_FILENO);
            FdGuard out_guard(STDOUT_FILENO);
            FdGuard err_guard(STDERR_FILENO);
            if (!cmd.redirections.empty() && !apply_redirections(cmd.redirections)) {
                return 1;
            }
            const BuiltinResult res = Builtins::execute(cmd.args, shell);
            std::cout << std::flush;
            std::cerr << std::flush;
            return res.exit_status;
        }
    }

    return execute_pipeline(expanded, pipeline.background, std::string(raw_line), shell);
}

int Executor::execute_command_list(const CommandList& list,
                                   std::string_view raw_line,
                                   Shell& shell) {
    int status = shell.last_status();
    for (const auto& pipeline : list.pipelines) {
        status = execute_single_pipeline(pipeline, raw_line, shell);
        shell.set_last_status(status);
        if (shell.should_exit()) {
            break;
        }
    }
    return status;
}

int Executor::execute_line(std::string_view line, Shell& shell) {
    const LexResult lex = Lexer::tokenize(line);
    if (!lex.ok) {
        std::cerr << "minishell: syntax error: " << lex.error << '\n';
        shell.set_last_status(2);
        return 2;
    }
    if (lex.tokens.empty()) {
        return shell.last_status();
    }

    const ParseResult parsed = Parser::parse(lex.tokens);
    if (!parsed.ok) {
        std::cerr << "minishell: " << parsed.error << '\n';
        shell.set_last_status(2);
        return 2;
    }

    return execute_command_list(parsed.command_list, line, shell);
}

} // namespace minishell
