#pragma once

#include "minishell/types.hpp"

#include <string>
#include <string_view>
#include <vector>

namespace minishell {

struct LexResult {
    bool ok = true;
    std::vector<Token> tokens;
    std::string error;
    std::size_t error_position = 0;
};

class Lexer {
public:
    static LexResult tokenize(std::string_view input);
};

} // namespace minishell
