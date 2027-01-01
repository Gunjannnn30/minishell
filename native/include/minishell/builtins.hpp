#pragma once

#include <string>
#include <string_view>
#include <vector>

namespace minishell {

class Shell;

struct BuiltinResult {
    bool handled = false;
    int exit_status = 0;
};

class Builtins {
public:
    [[nodiscard]] static bool is_builtin(std::string_view name);
    [[nodiscard]] static const std::vector<std::string_view>& names();
    static BuiltinResult execute(const std::vector<std::string>& args, Shell& shell);
};

} // namespace minishell
