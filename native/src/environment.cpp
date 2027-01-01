#include "minishell/environment.hpp"

#include <unistd.h>

#include <algorithm>
#include <cctype>
#include <cstdlib>

extern char** environ;

namespace minishell {

namespace {

bool is_name_start(char ch) {
    return std::isalpha(static_cast<unsigned char>(ch)) != 0 || ch == '_';
}

bool is_name_char(char ch) {
    return std::isalnum(static_cast<unsigned char>(ch)) != 0 || ch == '_';
}

} // namespace

Environment::Environment() = default;

void Environment::load_from_system() {
    vars_.clear();
    if (environ == nullptr) {
        return;
    }
    for (char** entry = environ; *entry != nullptr; ++entry) {
        std::string_view line(*entry);
        const std::size_t eq = line.find('=');
        if (eq != std::string_view::npos) {
            vars_[std::string(line.substr(0, eq))] = std::string(line.substr(eq + 1));
        }
    }
}

void Environment::load_from_pairs(const std::vector<std::string>& entries) {
    vars_.clear();
    for (const auto& line : entries) {
        const std::size_t eq = line.find('=');
        if (eq != std::string::npos) {
            vars_[line.substr(0, eq)] = line.substr(eq + 1);
        }
    }
}

std::optional<std::string> Environment::get(std::string_view name) const {
    auto it = vars_.find(std::string(name));
    if (it == vars_.end()) {
        return std::nullopt;
    }
    return it->second;
}

bool Environment::contains(std::string_view name) const {
    return vars_.find(std::string(name)) != vars_.end();
}

bool Environment::is_valid_name(std::string_view name) {
    if (name.empty() || !is_name_start(name[0])) {
        return false;
    }
    for (std::size_t i = 1; i < name.size(); ++i) {
        if (!is_name_char(name[i])) {
            return false;
        }
    }
    return true;
}

bool Environment::set(std::string_view name, std::string value) {
    if (!is_valid_name(name)) {
        return false;
    }
    const std::string key(name);
    vars_[key] = std::move(value);
    ::setenv(key.c_str(), vars_[key].c_str(), 1);
    return true;
}

bool Environment::unset(std::string_view name) {
    if (!is_valid_name(name)) {
        return false;
    }
    const std::string key(name);
    vars_.erase(key);
    ::unsetenv(key.c_str());
    return true;
}

std::vector<std::pair<std::string, std::string>> Environment::sorted_entries() const {
    std::vector<std::pair<std::string, std::string>> out(vars_.begin(), vars_.end());
    std::sort(out.begin(), out.end(),
              [](const auto& a, const auto& b) { return a.first < b.first; });
    return out;
}

std::vector<std::string> Environment::to_envp_strings() const {
    std::vector<std::string> out;
    out.reserve(vars_.size());
    for (const auto& [k, v] : sorted_entries()) {
        out.push_back(k + "=" + v);
    }
    return out;
}

std::string Environment::expand_text(std::string_view text, int last_status) const {
    std::string out;
    out.reserve(text.size());

    std::size_t i = 0;
    const std::size_t n = text.size();
    while (i < n) {
        if (text[i] != '$') {
            out.push_back(text[i]);
            ++i;
            continue;
        }

        if (i + 1 >= n) {
            out.push_back('$');
            break;
        }

        const char next = text[i + 1];
        if (next == '?') {
            out += std::to_string(last_status);
            i += 2;
        } else if (next == '$') {
            out += std::to_string(static_cast<long>(::getpid()));
            i += 2;
        } else if (next == '{') {
            const std::size_t close = text.find('}', i + 2);
            if (close == std::string_view::npos) {
                out.push_back('$');
                ++i;
                continue;
            }
            const std::string_view name = text.substr(i + 2, close - (i + 2));
            if (name == "?") {
                out += std::to_string(last_status);
            } else if (name == "$") {
                out += std::to_string(static_cast<long>(::getpid()));
            } else if (is_valid_name(name)) {
                if (auto val = get(name)) {
                    out += *val;
                }
            } else {
                out.append(text.substr(i, close - i + 1));
            }
            i = close + 1;
        } else if (is_name_start(next)) {
            std::size_t end = i + 2;
            while (end < n && is_name_char(text[end])) {
                ++end;
            }
            const std::string_view name = text.substr(i + 1, end - (i + 1));
            if (auto val = get(name)) {
                out += *val;
            }
            i = end;
        } else {
            out.push_back('$');
            ++i;
        }
    }

    return out;
}

std::string Environment::expand_word(const std::vector<WordPart>& parts, int last_status) const {
    std::string out;
    for (const auto& part : parts) {
        if (part.expandable) {
            out += expand_text(part.text, last_status);
        } else {
            out += part.text;
        }
    }
    return out;
}

ExpandedCommand Environment::expand_command(const SimpleCommand& cmd, int last_status) const {
    ExpandedCommand expanded;
    expanded.args.reserve(cmd.arg_parts.size());
    for (const auto& arg : cmd.arg_parts) {
        expanded.args.push_back(expand_word(arg, last_status));
    }
    expanded.redirections.reserve(cmd.redirections.size());
    for (const auto& r : cmd.redirections) {
        expanded.redirections.push_back(
            ExpandedRedirection{r.kind, expand_word(r.target_parts, last_status)});
    }
    return expanded;
}

} // namespace minishell
