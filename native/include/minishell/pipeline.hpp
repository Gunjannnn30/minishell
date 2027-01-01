#pragma once

#include "minishell/types.hpp"

#include <string>
#include <vector>

namespace minishell {

class Shell;

// Execute a pipeline of 1 or more commands with optional background execution.
int execute_pipeline(const std::vector<ExpandedCommand>& commands,
                     bool background,
                     std::string raw_command,
                     Shell& shell);

} // namespace minishell
