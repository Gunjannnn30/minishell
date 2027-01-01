# MiniShell Architecture

MiniShell separates command processing into focused, testable stages so that parsing, expansion, descriptor wiring, and process management remain easy to reason about.

## Execution Flow

```text
User Input
  ↓
Lexer (native/src/lexer.cpp)
  ↓
Parser (native/src/parser.cpp)
  ↓
CommandList / Pipeline AST (native/include/minishell/types.hpp)
  ↓
Environment Expansion (native/src/environment.cpp)
  ↓
Executor (native/src/executor.cpp)
  ├── Single foreground built-in → Builtins::execute() in-process with FdGuard
  └── External command / pipeline / background job → execute_pipeline()
        ├── pipe() × (N - 1) wrapped in UniqueFd
        ├── fork() × N with setpgid() in both parent & child
        ├── dup2() stdin/stdout wiring + close_all_pipes()
        ├── apply_redirections() (<, >, >>, 2>, 2>>)
        ├── reset child signal dispositions to SIG_DFL
        └── execvp() or Builtins::execute() → waitpid_retry()
  ↓
Output & Exit Status ($?)
```

## Module Responsibilities

| File | Responsibility |
| --- | --- |
| `native/include/minishell/fd.hpp` | `UniqueFd` RAII descriptor wrapper and `FdGuard` save/restore guard for built-ins. |
| `native/src/lexer.cpp` | Tokenizes words, quotes (`'...'`, `"..."`), escapes, comments, pipes, redirections (`<`, `>`, `>>`, `2>`, `2>>`), `&`, and `;`. Tracks per-segment `WordPart::expandable`. |
| `native/src/parser.cpp` | Builds `CommandList` -> `Pipeline` -> `SimpleCommand` AST and reports syntax errors with positions. |
| `native/src/environment.cpp` | Manages environment variables synchronized with `setenv`/`unsetenv` and expands `$VAR`, `${VAR}`, `$?`, and `$$`. |
| `native/src/redirection.cpp` | Opens redirection targets with `0644` permissions and wires them via `dup2()` retrying on `EINTR`. |
| `native/src/builtins.cpp` | Implements `cd`, `pwd`, `exit`, `echo`, `history`, `clear`, `export`, `unset`, `env`, `help`, `jobs`, `fg`, `bg`. |
| `native/src/pipeline.cpp` | Allocates pipes, spawns stages, closes unused descriptors, manages foreground terminal process group, and collects statuses. |
| `native/src/jobs.cpp` | Tracks active/stopped jobs, reaps background children with `WNOHANG`, and decodes POSIX wait statuses. |
| `native/src/history.cpp` | Persists command history with `0600` permissions, configurable limit, duplicate suppression, and sensitive-input filtering. |
| `native/src/shell.cpp` | Hosts the REPL, `termios` raw-mode line editor (Up/Down history, Ctrl+R reverse search, Ctrl+C/D/L), and signal handling. |

## Browser Architecture

The web application under `web/` mirrors the lexer, parser, and expansion logic in strict TypeScript (`web/src/simulator/`). Commands execute solely against an in-memory `VirtualFileSystem` — never via `eval`, dynamic code generation, or a backend shell endpoint. Both runtimes share behavioral contracts through `fixtures/shared_cases.json`.
