#include "minishell/builtins.hpp"

#include "minishell/shell.hpp"

#include <unistd.h>

#include <cerrno>
#include <cstdlib>
#include <cstring>
#include <iostream>
#include <limits.h>
#include <string>
#include <vector>

namespace minishell {

namespace {

int builtin_cd(const std::vector<std::string>& args, Shell& shell) {
    if (args.size() > 2) {
        std::cerr << "cd: too many arguments\n";
        return 1;
    }

    std::string target;
    bool print_dir = false;
    if (args.size() == 1 || args[1] == "~") {
        auto home = shell.env().get("HOME");
        if (!home || home->empty()) {
            std::cerr << "cd: HOME not set\n";
            return 1;
        }
        target = *home;
    } else if (args[1] == "-") {
        auto oldpwd = shell.env().get("OLDPWD");
        if (!oldpwd || oldpwd->empty()) {
            std::cerr << "cd: OLDPWD not set\n";
            return 1;
        }
        target = *oldpwd;
        print_dir = true;
    } else if (args[1].size() >= 2 && args[1][0] == '~' && args[1][1] == '/') {
        auto home = shell.env().get("HOME");
        if (!home || home->empty()) {
            std::cerr << "cd: HOME not set\n";
            return 1;
        }
        target = *home + args[1].substr(1);
    } else {
        target = args[1];
    }

    char old_buf[PATH_MAX];
    std::string old_dir;
    if (::getcwd(old_buf, sizeof(old_buf)) != nullptr) {
        old_dir = old_buf;
    }

    if (::chdir(target.c_str()) != 0) {
        std::cerr << "cd: " << target << ": " << std::strerror(errno) << '\n';
        return 1;
    }

    char new_buf[PATH_MAX];
    if (::getcwd(new_buf, sizeof(new_buf)) != nullptr) {
        if (!old_dir.empty()) {
            shell.env().set("OLDPWD", old_dir);
        }
        shell.env().set("PWD", new_buf);
        if (print_dir) {
            std::cout << new_buf << '\n';
        }
    }
    return 0;
}

int builtin_pwd(Shell& shell) {
    char buf[PATH_MAX];
    if (::getcwd(buf, sizeof(buf)) != nullptr) {
        std::cout << buf << '\n';
        return 0;
    }
    if (auto pwd = shell.env().get("PWD")) {
        std::cout << *pwd << '\n';
        return 0;
    }
    std::cerr << "pwd: " << std::strerror(errno) << '\n';
    return 1;
}

int builtin_exit(const std::vector<std::string>& args, Shell& shell) {
    int code = shell.last_status();
    if (args.size() > 2) {
        std::cerr << "exit: too many arguments\n";
        return 1;
    }
    if (args.size() == 2) {
        char* end = nullptr;
        errno = 0;
        const long parsed = std::strtol(args[1].c_str(), &end, 10);
        if (errno != 0 || end == args[1].c_str() || *end != '\0') {
            std::cerr << "exit: " << args[1] << ": numeric argument required\n";
            shell.request_exit(2);
            return 2;
        }
        code = static_cast<int>(parsed & 0xFF);
    }
    shell.request_exit(code);
    return code;
}

int builtin_echo(const std::vector<std::string>& args) {
    bool newline = true;
    std::size_t start = 1;
    if (args.size() > 1 && args[1] == "-n") {
        newline = false;
        start = 2;
    }
    for (std::size_t i = start; i < args.size(); ++i) {
        if (i > start) {
            std::cout << ' ';
        }
        std::cout << args[i];
    }
    if (newline) {
        std::cout << '\n';
    }
    std::cout.flush();
    return 0;
}

int builtin_history(const std::vector<std::string>& args, Shell& shell) {
    if (args.size() >= 2 && args[1] == "-c") {
        shell.history().clear();
        return 0;
    }
    const auto& entries = shell.history().entries();
    for (std::size_t i = 0; i < entries.size(); ++i) {
        std::cout << (i + 1) << "  " << entries[i] << '\n';
    }
    return 0;
}

int builtin_clear() {
    std::cout << "\033[2J\033[H" << std::flush;
    return 0;
}

int builtin_export(const std::vector<std::string>& args, Shell& shell) {
    if (args.size() == 1) {
        for (const auto& [k, v] : shell.env().sorted_entries()) {
            std::cout << "export " << k << "=\"" << v << "\"\n";
        }
        return 0;
    }

    int status = 0;
    for (std::size_t i = 1; i < args.size(); ++i) {
        const std::string& arg = args[i];
        const std::size_t eq = arg.find('=');
        if (eq == std::string::npos) {
            if (!Environment::is_valid_name(arg)) {
                std::cerr << "export: '" << arg << "': not a valid identifier\n";
                status = 1;
                continue;
            }
            if (!shell.env().contains(arg)) {
                shell.env().set(arg, "");
            }
        } else {
            const std::string name = arg.substr(0, eq);
            const std::string val = arg.substr(eq + 1);
            if (!Environment::is_valid_name(name)) {
                std::cerr << "export: '" << name << "': not a valid identifier\n";
                status = 1;
                continue;
            }
            shell.env().set(name, val);
        }
    }
    return status;
}

int builtin_unset(const std::vector<std::string>& args, Shell& shell) {
    int status = 0;
    for (std::size_t i = 1; i < args.size(); ++i) {
        if (!Environment::is_valid_name(args[i])) {
            std::cerr << "unset: '" << args[i] << "': not a valid identifier\n";
            status = 1;
            continue;
        }
        shell.env().unset(args[i]);
    }
    return status;
}

int builtin_env(Shell& shell) {
    for (const auto& [k, v] : shell.env().sorted_entries()) {
        std::cout << k << '=' << v << '\n';
    }
    return 0;
}

int builtin_jobs(Shell& shell) {
    const auto notifications = shell.jobs().reap_background();
    for (const auto& note : notifications) {
        std::cout << note << '\n';
    }
    for (const auto& job : shell.jobs().jobs()) {
        std::cout << "[" << job.id << "]  " << JobTable::state_name(job.state) << "\t\t"
                  << job.command << '\n';
    }
    return 0;
}

int parse_job_id(const std::vector<std::string>& args, Shell& shell, int& out_id) {
    if (args.size() < 2) {
        Job* recent = shell.jobs().find_most_recent();
        if (recent == nullptr) {
            return -1;
        }
        out_id = recent->id;
        return 0;
    }
    std::string raw = args[1];
    if (!raw.empty() && raw[0] == '%') {
        raw.erase(0, 1);
    }
    char* end = nullptr;
    errno = 0;
    const long id = std::strtol(raw.c_str(), &end, 10);
    if (errno != 0 || end == raw.c_str() || *end != '\0' || id <= 0) {
        return -2;
    }
    out_id = static_cast<int>(id);
    return 0;
}

int builtin_fg(const std::vector<std::string>& args, Shell& shell) {
    int id = 0;
    const int rc = parse_job_id(args, shell, id);
    if (rc == -1) {
        std::cerr << "fg: no current job\n";
        return 1;
    }
    if (rc == -2) {
        std::cerr << "fg: invalid job id: " << args[1] << '\n';
        return 1;
    }
    return shell.bring_job_to_foreground(id);
}

int builtin_bg(const std::vector<std::string>& args, Shell& shell) {
    int id = 0;
    const int rc = parse_job_id(args, shell, id);
    if (rc == -1) {
        std::cerr << "bg: no current job\n";
        return 1;
    }
    if (rc == -2) {
        std::cerr << "bg: invalid job id: " << args[1] << '\n';
        return 1;
    }
    return shell.continue_job_in_background(id);
}

int builtin_help() {
    std::cout
        << "MiniShell built-in commands:\n"
        << "  cd [dir]          Change the current working directory (supports ~ and -)\n"
        << "  pwd               Print the current working directory\n"
        << "  echo [-n] [args]  Write arguments to standard output\n"
        << "  export [K[=V]]    Set environment variables or list exported variables\n"
        << "  unset <name>...   Remove environment variables\n"
        << "  env               Display all environment variables\n"
        << "  history [-c]      Show command history (-c clears current history)\n"
        << "  clear             Clear the terminal screen\n"
        << "  jobs              List active background and stopped jobs\n"
        << "  fg [%id]          Move a job to the foreground\n"
        << "  bg [%id]          Resume a stopped job in the background\n"
        << "  help              Display this help summary\n"
        << "  exit [code]       Exit MiniShell with optional numeric status code\n"
        << "\nSupported syntax: pipelines (|), redirections (<, >, >>, 2>, 2>>),\n"
        << "quotes ('...' and \"...\"), escapes (\\), variables ($VAR, ${VAR}, $?),\n"
        << "command lists (;), and background execution (&).\n";
    return 0;
}

} // namespace

const std::vector<std::string_view>& Builtins::names() {
    static const std::vector<std::string_view> kBuiltins = {
        "cd", "pwd", "exit", "echo", "history", "clear", "export", "unset", "env", "help",
        "jobs", "fg", "bg",
    };
    return kBuiltins;
}

bool Builtins::is_builtin(std::string_view name) {
    for (std::string_view b : names()) {
        if (b == name) {
            return true;
        }
    }
    return false;
}

BuiltinResult Builtins::execute(const std::vector<std::string>& args, Shell& shell) {
    if (args.empty()) {
        return {false, 0};
    }
    const std::string& cmd = args[0];

    if (cmd == "cd") {
        return {true, builtin_cd(args, shell)};
    }
    if (cmd == "pwd") {
        return {true, builtin_pwd(shell)};
    }
    if (cmd == "exit") {
        return {true, builtin_exit(args, shell)};
    }
    if (cmd == "echo") {
        return {true, builtin_echo(args)};
    }
    if (cmd == "history") {
        return {true, builtin_history(args, shell)};
    }
    if (cmd == "clear") {
        return {true, builtin_clear()};
    }
    if (cmd == "export") {
        return {true, builtin_export(args, shell)};
    }
    if (cmd == "unset") {
        return {true, builtin_unset(args, shell)};
    }
    if (cmd == "env") {
        return {true, builtin_env(shell)};
    }
    if (cmd == "help") {
        return {true, builtin_help()};
    }
    if (cmd == "jobs") {
        return {true, builtin_jobs(shell)};
    }
    if (cmd == "fg") {
        return {true, builtin_fg(args, shell)};
    }
    if (cmd == "bg") {
        return {true, builtin_bg(args, shell)};
    }

    return {false, 0};
}

} // namespace minishell
