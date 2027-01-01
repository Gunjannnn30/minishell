#pragma once

#include "minishell/types.hpp"

#include <string>
#include <vector>

namespace minishell {

struct ParseResult {
    bool ok = true;
    CommandList command_list;
    std::string error;
    std::size_t error_position = 0;
};

class Parser {
public:
    static ParseResult parse(const std::vector<Token>& tokens);
};

} // namespace minishell
