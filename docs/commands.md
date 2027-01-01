# Supported Commands

## Native Built-in Commands

| Command | Syntax | Description |
| --- | --- | --- |
| `cd` | `cd [dir]` | Changes the shell process working directory. Supports `~`, `~/path`, and `-` (previous directory via `OLDPWD`). |
| `pwd` | `pwd` | Prints the current working directory using `getcwd()`. |
| `echo` | `echo [-n] [args...]` | Writes space-separated arguments to stdout. `-n` omits the trailing newline. |
| `export` | `export [KEY[=VALUE]...]` | Sets environment variables in the shell process or lists exported variables sorted by name. |
| `unset` | `unset <name>...` | Removes validated POSIX variable names from the environment. |
| `env` | `env` | Prints all environment variables sorted as `KEY=VALUE`. |
| `history` | `history [-c]` | Displays recorded command history with 1-based indexes. `-c` clears history. |
| `clear` | `clear` | Clears the terminal viewport using ANSI escape sequence `\033[2J\033[H`. |
| `jobs` | `jobs` | Reaps finished background children and prints active/stopped jobs. |
| `fg` | `fg [%id]` | Moves a background or stopped job into the foreground and gives it terminal control. |
| `bg` | `bg [%id]` | Sends `SIGCONT` to resume a stopped job in the background. |
| `help` | `help` | Prints built-in command list and syntax overview. |
| `exit` | `exit [code]` | Exits MiniShell cleanly with optional numeric exit code (`0–255`). |

## External Commands (Native)

Any command not listed above is resolved via `PATH` using `execvp()`. Missing commands exit with status `127`; permission errors exit with status `126`.

## Browser Simulator Commands

The web playground implements all built-ins above (with simulated job state) plus a safe in-memory subset of standard utilities:

- `ls [-la] [path...]`
- `cat [file...]`
- `printf <text>`
- `sort [file...]`
- `uniq [file...]`
- `wc [-lwc] [file...]`
- `grep [-i] <pattern> [file...]`
- `head [-n N] [file...]`
- `tail [-n N] [file...]`
- `mkdir <dir>...`
- `touch <file>...`
- `rm [-r] <path>...`
- `sleep <seconds>` (simulated, returns immediately)
- `whoami`, `date`

Unsupported commands return exit status `127` with a helpful message suggesting `help`.
