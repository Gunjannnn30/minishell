#pragma once

#include "minishell/types.hpp"

#include <string>

namespace minishell {

class Shell;

class Executor {
public:
    static int execute_line(std::string_view line, Shell& shell);
    static int execute_command_list(const CommandList& list,
                                    std::string_view raw_line,
                                    Shell& shell);
    static int execute_single_pipeline(const Pipeline& pipeline,
                                       std::string_view raw_line,
                                       Shell& shell);
};

} // namespace minishell
