#pragma once

#include <cstddef>
#include <optional>
#include <string>
#include <string_view>
#include <vector>

namespace minishell {

class History {
public:
    explicit History(std::size_t max_entries = 500, std::string file_path = {});

    [[nodiscard]] std::size_t max_entries() const noexcept { return max_entries_; }
    void set_max_entries(std::size_t max_entries);

    [[nodiscard]] const std::string& file_path() const noexcept { return file_path_; }
    void set_file_path(std::string path) { file_path_ = std::move(path); }

    [[nodiscard]] const std::vector<std::string>& entries() const noexcept { return entries_; }

    // Adds an entry unless empty, duplicate of previous entry, or sensitive.
    // Returns true if recorded.
    bool add(std::string_view line);

    void clear();

    bool load();
    bool save() const;

    // Reverse substring search from the most recent entry.
    [[nodiscard]] std::optional<std::size_t> search_reverse(std::string_view query,
                                                            std::size_t start_index) const;

    // Heuristic to avoid persisting secrets or leading-space commands.
    [[nodiscard]] static bool is_sensitive(std::string_view line);

    [[nodiscard]] static std::string default_history_path();

private:
    void trim_to_limit();

    std::size_t max_entries_;
    std::string file_path_;
    std::vector<std::string> entries_;
};

} // namespace minishell
