#include "minishell/history.hpp"

#include "minishell/fd.hpp"

#include <fcntl.h>
#include <sys/stat.h>
#include <unistd.h>

#include <algorithm>
#include <array>
#include <cctype>
#include <cerrno>
#include <cstdlib>
#include <fstream>
#include <sstream>

namespace minishell {

namespace {

std::string to_upper(std::string_view s) {
    std::string out;
    out.reserve(s.size());
    for (char ch : s) {
        out.push_back(static_cast<char>(std::toupper(static_cast<unsigned char>(ch))));
    }
    return out;
}

std::string_view trim_right(std::string_view s) {
    while (!s.empty() && (s.back() == ' ' || s.back() == '\t' || s.back() == '\r' ||
                          s.back() == '\n')) {
        s.remove_suffix(1);
    }
    return s;
}

} // namespace

History::History(std::size_t max_entries, std::string file_path)
    : max_entries_(max_entries),
      file_path_(file_path.empty() ? default_history_path() : std::move(file_path)) {}

void History::set_max_entries(std::size_t max_entries) {
    max_entries_ = max_entries;
    trim_to_limit();
}

void History::trim_to_limit() {
    if (max_entries_ == 0) {
        entries_.clear();
        return;
    }
    if (entries_.size() > max_entries_) {
        const auto drop = static_cast<std::ptrdiff_t>(entries_.size() - max_entries_);
        entries_.erase(entries_.begin(), entries_.begin() + drop);
    }
}

bool History::is_sensitive(std::string_view line) {
    if (line.empty()) {
        return true;
    }
    // Leading space convention (like bash HISTCONTROL=ignorespace) skips recording.
    if (line.front() == ' ' || line.front() == '\t') {
        return true;
    }
    const std::string upper = to_upper(line);
    constexpr std::array<std::string_view, 6> kMarkers = {
        "PASSWORD=",
        "PASSWD=",
        "SECRET=",
        "API_KEY=",
        "ACCESS_TOKEN=",
        "TOKEN=",
    };
    for (std::string_view marker : kMarkers) {
        if (upper.find(marker) != std::string::npos) {
            return true;
        }
    }
    return false;
}

bool History::add(std::string_view line) {
    const std::string_view trimmed = trim_right(line);
    if (trimmed.empty() || is_sensitive(trimmed)) {
        return false;
    }
    if (!entries_.empty() && entries_.back() == trimmed) {
        return false;
    }
    entries_.emplace_back(trimmed);
    trim_to_limit();
    return true;
}

void History::clear() { entries_.clear(); }

bool History::load() {
    if (file_path_.empty()) {
        return false;
    }
    std::ifstream in(file_path_);
    if (!in.is_open()) {
        return false;
    }
    entries_.clear();
    std::string line;
    while (std::getline(in, line)) {
        if (!line.empty() && line.back() == '\r') {
            line.pop_back();
        }
        if (!line.empty() && !is_sensitive(line)) {
            entries_.push_back(std::move(line));
        }
    }
    trim_to_limit();
    return true;
}

bool History::save() const {
    if (file_path_.empty()) {
        return false;
    }

    // Open with strict user-only permissions (0600) so history is never world-readable.
    UniqueFd fd(::open(file_path_.c_str(), O_WRONLY | O_CREAT | O_TRUNC,
                       S_IRUSR | S_IWUSR));
    if (!fd.valid()) {
        return false;
    }
    // Enforce permissions even if the file already existed with looser mode.
    (void)::fchmod(fd.get(), S_IRUSR | S_IWUSR);

    std::ostringstream buffer;
    for (const auto& entry : entries_) {
        buffer << entry << '\n';
    }
    const std::string data = buffer.str();
    std::size_t written = 0;
    while (written < data.size()) {
        const ssize_t rc = ::write(fd.get(), data.data() + written, data.size() - written);
        if (rc < 0) {
            if (errno == EINTR) {
                continue;
            }
            return false;
        }
        written += static_cast<std::size_t>(rc);
    }
    return true;
}

std::optional<std::size_t> History::search_reverse(std::string_view query,
                                                   std::size_t start_index) const {
    if (entries_.empty() || query.empty()) {
        return std::nullopt;
    }
    const std::size_t clamped = std::min(start_index, entries_.size() - 1);
    for (std::size_t idx = clamped + 1; idx > 0; --idx) {
        if (entries_[idx - 1].find(query) != std::string::npos) {
            return idx - 1;
        }
    }
    return std::nullopt;
}

std::string History::default_history_path() {
    if (const char* home = std::getenv("HOME"); home != nullptr && *home != '\0') {
        return std::string(home) + "/.minishell_history";
    }
    return ".minishell_history";
}

} // namespace minishell
