#pragma once

#include "minishell/types.hpp"

#include <optional>
#include <string>
#include <string_view>
#include <unordered_map>
#include <vector>

namespace minishell {

class Environment {
public:
    Environment();

    // Load from POSIX environ (or custom entries for testing).
    void load_from_system();
    void load_from_pairs(const std::vector<std::string>& entries);

    [[nodiscard]] std::optional<std::string> get(std::string_view name) const;
    [[nodiscard]] bool contains(std::string_view name) const;
    bool set(std::string_view name, std::string value);
    bool unset(std::string_view name);

    [[nodiscard]] std::vector<std::pair<std::string, std::string>> sorted_entries() const;
    [[nodiscard]] std::vector<std::string> to_envp_strings() const;

    // Validate POSIX identifier name: [A-Za-z_][A-Za-z0-9_]*
    [[nodiscard]] static bool is_valid_name(std::string_view name);

    // Expand $VAR, ${VAR}, $?, $$ in expandable word parts.
    [[nodiscard]] std::string expand_word(const std::vector<WordPart>& parts,
                                          int last_status) const;

    // Expand a parsed SimpleCommand into concrete argv and redirection targets.
    [[nodiscard]] ExpandedCommand expand_command(const SimpleCommand& cmd,
                                                 int last_status) const;

private:
    [[nodiscard]] std::string expand_text(std::string_view text, int last_status) const;

    std::unordered_map<std::string, std::string> vars_;
};

} // namespace minishell
