#include "minishell/shell.hpp"

#include <iostream>
#include <string_view>

int main(int argc, char** argv) {
    minishell::Shell shell;

    // Support -c "command" mode for scripting and automated integration tests.
    if (argc >= 3 && std::string_view(argv[1]) == "-c") {
        return shell.run_command_string(argv[2]);
    }
    if (argc == 2 && (std::string_view(argv[1]) == "--version" ||
                      std::string_view(argv[1]) == "-v")) {
        std::cout << "MiniShell 1.0.0\n";
        return 0;
    }
    if (argc == 2 && (std::string_view(argv[1]) == "--help" ||
                      std::string_view(argv[1]) == "-h")) {
        std::cout << "Usage: minishell [options]\n"
                  << "  -c <command>   Execute a single command string and exit\n"
                  << "  -v, --version  Show version information\n"
                  << "  -h, --help     Show this help message\n";
        return 0;
    }
    if (argc > 1) {
        std::cerr << "minishell: unsupported argument: " << argv[1] << '\n';
        return 2;
    }

    return shell.run_interactive();
}
