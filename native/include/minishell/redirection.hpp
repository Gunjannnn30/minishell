#pragma once

#include "minishell/types.hpp"

#include <vector>

namespace minishell {

// Apply all redirections in order to the current process's file descriptors.
// Returns true on success; writes diagnostic message to stderr on failure.
bool apply_redirections(const std::vector<ExpandedRedirection>& redirections);

} // namespace minishell
