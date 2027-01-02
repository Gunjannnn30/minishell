# MiniShell

A **Unix-style command-line shell** written in **C++17** using real **POSIX system calls**, paired with a zero-install, **browser-local interactive playground** built with React, TypeScript, Vite, and xterm.js.

## Links

- **Repository:** https://github.com/Gunjannnn30/minishell
- **Live Playground:** https://minishell-playground.vercel.app
- **Latest Release (`v1.0.0` Linux x86_64 binary):** https://github.com/Gunjannnn30/minishell/releases/tag/v1.0.0
- **Documentation Folder:** [`docs/`](docs/)

## Table of Contents

- [Why I Made This Project](#why-i-made-this-project)
- [Screenshots](#screenshots)
- [What Is a Shell?](#what-is-a-shell)
- [Features](#features)
- [How MiniShell Works (Step-by-Step Walkthrough)](#how-minishell-works-step-by-step-walkthrough)
- [Architecture & Repository Layout](#architecture--repository-layout)
- [Technology Stack — Explained in Detail](#technology-stack--explained-in-detail)
- [Glossary of Technical Terms & Definitions](#glossary-of-technical-terms--definitions)
- [Installation, Build & Testing](#installation-build--testing)
- [Frequently Asked Questions (FAQ)](#frequently-asked-questions-faq)
- [Security Model](#security-model)
- [Documentation](#documentation)
- [Known Limitations](#known-limitations)
- [Roadmap](#roadmap)
- [License](#license)

---

## Why I Made This Project

Most software engineers use a terminal every day, yet the machinery behind a single line like `cat notes.txt | sort | uniq > out.txt` often feels like a black box. I built MiniShell for three reasons:

1. **To learn operating-system internals firsthand rather than only reading about them.** Implementing a shell forces you to confront real POSIX behavior directly: how processes are cloned with `fork()`, how programs are replaced with `execvp()`, how kernel pipe buffers propagate end-of-file (`EOF`), how file descriptors leak if you forget a single `close()`, how signals (`SIGINT`, `SIGTSTP`, `SIGCONT`) interact with terminal process groups, and why `waitpid()` must be retried on `EINTR` and called properly to prevent zombie processes.
2. **To bridge systems programming and usability.** Traditional C/C++ portfolio projects are difficult for recruiters, classmates, or reviewers to try quickly—especially on Windows, where POSIX headers do not exist natively. By pairing the real C++17 shell with a deterministic browser playground, anyone can explore quoting rules, pipelines, redirections, variables, and an educational POSIX process tree in seconds without installing anything.
3. **To practice production-quality engineering discipline on a systems codebase.** Instead of writing one giant `main.cpp`, MiniShell separates lexing, parsing, expansion, redirection, pipelines, built-ins, history, and job control into small RAII-backed modules, shares cross-runtime test fixtures (`fixtures/shared_cases.json`) between C++ GoogleTest and TypeScript Vitest, enforces `-Werror` with AddressSanitizer/UndefinedBehaviorSanitizer in Linux CI, and publishes reproducible Linux release binaries on version tags.

---

## Screenshots

### Overview
![MiniShell Overview](docs/images/overview.png)

### Interactive Playground
![MiniShell Interactive Playground](docs/images/playground.png)

### Architecture Flow
![MiniShell Architecture](docs/images/architecture.png)

### Mobile Playground (375px)
<img src="docs/images/mobile-playground.png" alt="MiniShell Mobile Playground" width="320" />

---

## What Is a Shell?

A **command-line shell** (such as Bash, Zsh, or Fish) is a user-space program that sits between **you** and the **operating system kernel**. It runs in a loop called a **REPL** (*Read–Eval–Print Loop*):

1. **Read** a line of text typed by the user (or piped from a script).
2. **Parse** that text into commands, arguments, quotes, variable references, redirections, and pipelines.
3. **Execute** built-in commands directly inside the shell process, or ask the kernel to launch external programs in child processes.
4. **Wait & report** the exit status (`0` for success, non-zero for errors), then display the prompt again.

MiniShell implements both:
- A **native C++17 shell** (`native/`) that actually makes POSIX system calls on Linux, macOS, or WSL.
- A **browser simulation** (`web/`) that mirrors the exact same parsing and expansion rules in TypeScript against an in-memory virtual filesystem—so it is safe to expose publicly on the web.

---

## Features

### Native C++17 Shell (`native/`)

- **Modular parsing pipeline:** Separate lexer (`lexer.cpp`), recursive parser (`parser.cpp`), environment expander (`environment.cpp`), and executor (`executor.cpp`). No monolithic source file.
- **13 built-in commands:**
  - `cd [dir]` — Change the shell process's working directory (supports `~`, `~/subpath`, and `-` via `OLDPWD`).
  - `pwd` — Print the current working directory via `getcwd()`.
  - `echo [-n] [args...]` — Write arguments to standard output (`-n` omits the trailing newline).
  - `export [KEY[=VALUE]...]` — Set or list environment variables inside the shell process and sync them with POSIX `setenv()`.
  - `unset <name>...` — Validate and remove environment variables via `unsetenv()`.
  - `env` — Display all environment variables sorted alphabetically as `KEY=VALUE`.
  - `history [-c]` — Print numbered command history (`-c` clears in-memory history).
  - `clear` — Clear the terminal screen using ANSI escape sequence `\033[2J\033[H`.
  - `jobs` — Reap finished background jobs and list running/stopped jobs.
  - `fg [%id]` — Resume a background or stopped job in the foreground and transfer terminal control to it.
  - `bg [%id]` — Send `SIGCONT` to resume a stopped job in the background.
  - `help` — List built-in commands and supported syntax.
  - `exit [code]` — Exit cleanly with an optional numeric exit status (`0–255`).
- **External command execution:** Resolves binaries along `PATH` using `execvp()` inside a forked child process. Returns exit status `127` when a command is not found, `126` on permission/execution errors, and `128 + signal` when terminated by a signal.
- **Multi-stage pipelines (`|`):** Connects two or more commands (e.g., `cat notes.txt | sort | uniq`) with kernel pipes created via `pipe()` and wired via `dup2()`. Deterministic closure of unused descriptors ensures downstream stages observe `EOF` and exit instead of hanging.
- **Stream redirection:** Supports input (`<`), output truncate (`>`), output append (`>>`), stderr truncate (`2>`), and stderr append (`2>>`). Output files are created with mode `0644` (`rw-r--r--`). Built-ins save and restore original descriptors using `FdGuard` (`fcntl` + `F_DUPFD_CLOEXEC`).
- **Quoting, escapes & variable expansion:**
  - Single quotes (`'...'`): completely literal—no escaping and no `$VAR` expansion.
  - Double quotes (`"..."`): expand `$VAR`, `${VAR}`, `$?`, and `$$`; `\` escapes `"`, `\`, `$`, `` ` ``, and newline.
  - Unquoted `\`: escapes the next character (spaces, operators, quotes, `$`).
  - Comments: unquoted `#` at the start of a token ignores the rest of the line.
  - Empty quoted arguments (`""` and `''`) are preserved as explicit empty strings.
- **Signals & job control:**
  - `Ctrl+C` (`SIGINT`) cancels the current input line in the shell instead of killing MiniShell, while foreground children keep default signal handling (`SIG_DFL`) so they can be interrupted normally.
  - Trailing `&` launches commands or pipelines in a dedicated background process group (`setpgid`).
  - Non-blocking reaping (`waitpid(..., WNOHANG | WUNTRACED | WCONTINUED)`) prevents zombie processes.
  - Interactive foreground handoff via `tcsetpgrp()` when stdin is a terminal (`isatty`).
- **Persistent, privacy-aware command history:**
  - Stored at `~/.minishell_history` with strict `0600` (owner read/write only) permissions enforced by `open()` and `fchmod()`.
  - Configurable size via `HISTSIZE` (default `500`).
  - Raw-mode `termios` line editing supports Left/Right, Home/End (`Ctrl+A`/`E`), Backspace, Delete, Up/Down history navigation, `Ctrl+R` reverse substring search, `Ctrl+L` clear, and `Ctrl+D` EOF exit.
  - Consecutive duplicate suppression and automatic skipping of commands starting with whitespace or containing secret markers (`PASSWORD=`, `PASSWD=`, `SECRET=`, `API_KEY=`, `ACCESS_TOKEN=`, `TOKEN=`).
- **Command lists & CLI flags:** Supports semicolon-separated pipelines (`;`), single-command execution (`./build/minishell -c "..."`), `--version` / `-v`, and `--help` / `-h`.

### Interactive Web Playground (`web/`)

- **5 pages:** `Overview` (`/`), `Playground` (`/playground`), `Architecture` (`/architecture`), `Docs` (`/docs`), and `Case Study` (`/case-study`).
- **xterm.js terminal:** Supports typing, Backspace, Enter, Up/Down history, `Ctrl+C`, `Ctrl+L`, dynamic resizing (`ResizeObserver` + `FitAddon`), and a touch-friendly command input bar for mobile devices.
- **Command Library sidebar:** 13 categorized exercises (`Basics`, `Pipelines`, `Redirection`, `Variables`, `Processes`) with one-click **Run** and **Insert** actions (collapsible on mobile).
- **Command Explanation & Educational Process Tree:** Shows the simulated parent shell, child processes, kernel pipes, redirected descriptors, and exact POSIX system calls that the native C++ shell executes for that command.
- **Safe in-memory virtual filesystem:** Pre-seeded with sample files (`notes.txt`, `README.md`, `CMakeLists.txt`, `native/src/*`, `docs/*`) supporting `pwd`, `cd`, `ls [-la]`, `cat`, `echo [-n]`, `printf`, `sort`, `uniq`, `wc [-lwc]`, `grep [-i]`, `head [-n N]`, `tail [-n N]`, `mkdir`, `touch`, `rm [-r]`, `export`, `unset`, `env`, `history [-c]`, `clear`, `jobs`, `fg`, `bg`, `sleep`, `whoami`, `date`, `help`, and `exit`.
- **Accessibility & responsiveness:** Skip-to-content link, visible focus rings, `aria-*` labels, keyboard shortcuts drawer, toast feedback on copy actions, reduced-motion CSS support, and verified zero horizontal overflow at `375px`, `768px`, `1024px`, and `1440px`.

---

## How MiniShell Works (Step-by-Step Walkthrough)

Suppose you type:

```bash
cat notes.txt | sort | uniq > out.txt
```

Here is the exact journey inside `native/`:

### 1. Input Reading (`shell.cpp`)
- If `stdin` is a terminal (`isatty(STDIN_FILENO) == 1`), `RawModeGuard` temporarily switches terminal attributes using `termios` so MiniShell receives individual keystrokes (enabling arrow keys, `Ctrl+R`, `Ctrl+A`/`E`, etc.). Because it is an RAII guard, original terminal flags are always restored when the line finishes—even on errors.
- If `stdin` is a pipe or script (like in automated integration tests), MiniShell skips raw mode and reads lines cleanly with `std::getline()`.

### 2. Lexing / Tokenization (`lexer.cpp`)
The lexer converts raw text into typed `Token` objects:
```text
[Word("cat")] [Word("notes.txt")] [Pipe("|")] [Word("sort")] [Pipe("|")] [Word("uniq")] [RedirectOut(">")] [Word("out.txt")]
```
Instead of flattening a word into a plain string early, each `Word` stores a vector of `WordPart { text, expandable }`:
- Text from single quotes (`'$NAME'`) gets `expandable = false`.
- Text from unquoted characters or double quotes (`"$NAME"`) gets `expandable = true`.
- Escaped characters (`\$NAME`, `\"`, `\ `) are stored with `expandable = false`.

Why does this matter? Mixed tokens like `pre"$USER"'$USER'post` expand accurately to `predev$USERpost` without fragile hidden placeholder characters.

Stderr redirections (`2>` and `2>>`) are recognized **only** when `2` starts an unquoted token immediately followed by `>`. That way `ls missing 2> errors.txt` emits `RedirectErr`, while `echo foo2>bar.txt` correctly emits `foo2`, `>`, `bar.txt`.

### 3. Parsing (`parser.cpp`)
The parser groups tokens into a structured **Abstract Syntax Tree (AST)**:
- `CommandList` — one or more pipelines separated by `;`.
- `Pipeline` — one or more `SimpleCommand` stages separated by `|`, plus a `background` boolean (`&`).
- `SimpleCommand` — argument `WordPart` lists and `Redirection` entries attached specifically to that stage.

Syntax errors—such as `| ls`, `ls |`, `ls | | cat`, or `echo hi >` with no filename—are caught here and return exit status `2` before any process is created.

### 4. Variable Expansion (`environment.cpp`)
Right before executing each pipeline (not before the whole line), MiniShell expands `$VAR`, `${VAR}`, `$?`, and `$$` inside expandable `WordPart` segments. Expanding lazily per pipeline guarantees that sequential commands like `export NAME=MiniShell; echo $NAME` see the newly exported variable immediately.

### 5. Dispatch & Execution (`executor.cpp`, `builtins.cpp`, `pipeline.cpp`, `redirection.cpp`)
- **Single foreground built-in:** Runs directly inside the MiniShell process so state mutations (`cd`, `export`, `unset`, `exit`, `history -c`, `fg`, `bg`) persist. Redirections on a built-in (like `env > vars.txt`) are wrapped in `FdGuard`, which duplicates the original descriptor using `fcntl(fd, F_DUPFD_CLOEXEC, 3)` and automatically restores it when the built-in returns.
- **Pipeline / external command / background job:**
  1. Allocates `N - 1` anonymous pipes (`pipe(raw_pipe)`) stored in `UniqueFd` pairs (`pipes[i][0]` = read end, `pipes[i][1]` = write end).
  2. Flushes C++ `std::cout`/`std::cerr` before `fork()` so buffered output is never duplicated inside children.
  3. Calls `fork()` once per stage.
  4. In each **child**:
     - Calls `setpgid(child_pid, target_pgid)` so every stage belongs to the same process group.
     - Restores default signal dispositions (`SIG_DFL`) for `SIGINT`, `SIGQUIT`, `SIGTSTP`, `SIGTTIN`, `SIGTTOU`.
     - Wires `stdin` (`fd 0`) to `pipes[i - 1][0]` (if not first stage) and `stdout` (`fd 1`) to `pipes[i][1]` (if not last stage) using `dup2()`.
     - Closes **all** pipe descriptors (`close_all_pipes()`).
     - Calls `apply_redirections()` after pipe wiring so explicit redirections (like `> out.txt` on the final stage or `2> err.txt`) override the pipe or terminal descriptors.
     - Runs `Builtins::execute()` and calls `_exit()`, or calls `execvp()` to replace the child image with the target executable.
  5. In the **parent**:
     - Calls `setpgid(pid, pgid)` as well (eliminating the classic race condition where the parent transfers terminal control before the child sets its own group).
     - **Closes all pipe ends immediately** so downstream readers receive `EOF` once upstream writers exit.
     - For background jobs (`&`), records the PIDs in `JobTable`, prints `[job_id] pid`, and returns `0` immediately.
     - For foreground jobs, transfers terminal control via `tcsetpgrp()`, waits for every child using `waitpid_retry(..., WUNTRACED)`, reclaims terminal control back to MiniShell, records the job if stopped (`Ctrl+Z`), and returns the rightmost stage's exit status (POSIX pipeline convention).

### 6. Why Closing Unused Pipe FDs Is Non-Negotiable
A pipe stays open for reading as long as **at least one process** holds its write end open. If the parent shell (or a sibling child) forgets to close `pipes[0][1]`, then `sort` or `uniq` will block forever waiting for more bytes even after `cat` has already exited—causing the entire pipeline to deadlock. Wrapping every descriptor in `UniqueFd` and calling `close_all_pipes()` guarantees deterministic cleanup.

---

## Architecture & Repository Layout

```text
MiniShell/
├── CMakeLists.txt                   # Root CMake build (C++17, strict warnings, sanitizers, GoogleTest)
├── LICENSE                          # MIT License
├── README.md                        # This comprehensive guide
├── .gitignore                       # Ignores build/, node_modules/, dist/, .env*, *.tsbuildinfo, .minishell_history
├── .clang-format                    # LLVM-based C++ formatting rules (4-space indent, 100-col limit)
├── fixtures/
│   └── shared_cases.json            # Cross-runtime test contract shared by C++ GoogleTest & Web Vitest
├── native/
│   ├── include/minishell/           # Public headers (fd.hpp, types.hpp, lexer.hpp, parser.hpp, ...)
│   ├── src/
│   │   ├── main.cpp                 # CLI entry point (-c, --version, --help, interactive REPL)
│   │   ├── shell.cpp                # REPL, termios raw-mode editor, signals, fg/bg terminal handoff
│   │   ├── lexer.cpp                # Tokenizer with per-segment WordPart expandability
│   │   ├── parser.cpp               # Builds CommandList / Pipeline / SimpleCommand AST
│   │   ├── environment.cpp          # Variable store, POSIX name validation, $VAR/${VAR}/$?/$$ expansion
│   │   ├── executor.cpp             # Chooses in-process built-in vs forked pipeline execution
│   │   ├── builtins.cpp             # 13 built-in commands
│   │   ├── pipeline.cpp             # pipe(), fork(), setpgid(), dup2(), execvp(), waitpid()
│   │   ├── redirection.cpp          # FdGuard + <, >, >>, 2>, 2>> file descriptor setup
│   │   ├── jobs.cpp                 # JobTable, WNOHANG reaping, EINTR retry, exit-status decoding
│   │   └── history.cpp              # Persistent 0600 history file, HISTSIZE limit, secret filtering
│   └── tests/                       # 9 GoogleTest suites (31 tests total, unit + real fork integration)
├── web/
│   ├── vercel.json                  # SPA rewrites + CSP & HTTP security headers
│   ├── vite.config.ts               # Vite bundler config
│   ├── vitest.config.ts             # Vitest unit test config
│   ├── playwright.config.ts         # Playwright E2E config
│   ├── tsconfig.json / tsconfig.app.json / tsconfig.build.json / tsconfig.node.json
│   ├── eslint.config.js             # ESLint 9 flat config with React Hooks + TypeScript rules
│   ├── src/
│   │   ├── pages/                   # OverviewPage, PlaygroundPage, ArchitecturePage, DocsPage, CaseStudyPage
│   │   ├── components/              # Navbar, Footer, TerminalView, TerminalPreview, ProcessTreeView, CodeBlock, ToastHost
│   │   ├── simulator/               # lexer.ts, parser.ts, vfs.ts, processTree.ts, examples.ts, shell.ts
│   │   ├── hooks/                   # useShellSession.ts, useToast.ts
│   │   ├── styles/                  # tokens.css, global.css, layout.css
│   │   └── types/                   # shell.ts
│   └── tests/
│       ├── unit/                    # 5 Vitest files (37 tests including shared_cases.json)
│       └── e2e/app.spec.ts          # Playwright browser smoke & responsive overflow tests
├── docs/
│   ├── architecture.md
│   ├── commands.md
│   ├── development.md
│   ├── security.md
│   ├── product-case-study.md
│   └── images/                      # Real Playwright screenshots
└── .github/workflows/
    ├── native-ci.yml                # Ubuntu Linux matrix: g++ (ASan/UBSan + -Werror) & clang++ (-Werror)
    ├── web-ci.yml                   # typecheck, lint, Vitest, Vite build, Playwright Chromium E2E
    └── release.yml                  # On v* tag: build, test, package Linux x86_64 tarball + sha256, publish Release
```

---

## Technology Stack — Explained in Detail

### Native Shell

#### **C++17** (`CMAKE_CXX_STANDARD 17`, extensions disabled)
- **What it is:** The ISO 2017 revision of the C++ language.
- **Why it was chosen:** Systems programming needs direct, zero-overhead access to POSIX C headers (`<unistd.h>`, `<sys/wait.h>`, `<termios.h>`, `<fcntl.h>`) while avoiding the manual memory-management and descriptor-leak bugs common in raw C.
- **How MiniShell uses it:**
  - **RAII (`UniqueFd`, `FdGuard`, `RawModeGuard`)** ensures file descriptors and terminal settings are deterministically released on every return path.
  - **`std::string_view`** allows zero-copy slicing inside the lexer and environment expander.
  - **`std::optional`** represents missing environment variables and reverse-search results cleanly without magic return values.
  - **`[[nodiscard]]`** flags prevent callers from silently ignoring status or validity checks.
- **Compiler strictness:** Compiled with `-Wall -Wextra -Wpedantic -Wshadow -Wconversion -Wsign-conversion -Werror` in CI—catching implicit integer narrowing, shadowed variables, and non-standard extensions immediately.
- **Alternatives considered:** Plain C (more error-prone for dynamic strings, token vectors, and FD cleanup) or Rust (great safety, but C/C++ aligns directly with standard POSIX systems textbooks and `man7.org` APIs).

#### **POSIX System Calls (Linux / Unix Kernel Interface)**
- **What it is:** The *Portable Operating System Interface* standard defining how user programs ask a Unix-like kernel to create processes, manage files, route signals, and control terminals.
- **Exact syscalls used in MiniShell:**
  - `fork()` — Clones the current process into a parent and child process.
  - `execvp()` — Replaces the child process's memory image with an executable searched on `PATH`.
  - `waitpid()` — Synchronizes with child state changes (exit, signal termination, stop, continue) and reaps zombies.
  - `pipe()` — Creates a unidirectional kernel byte buffer returning `[read_fd, write_fd]`.
  - `dup2()` — Atomically redirects one file descriptor slot (e.g., `0`, `1`, `2`) to refer to another open file or pipe.
  - `open()` / `read()` / `write()` / `close()` — Low-level file and descriptor I/O with explicit mode flags (`0644` for redirection outputs, `0600` for history).
  - `fcntl(..., F_DUPFD_CLOEXEC, 3)` — Safely duplicates built-in descriptors above stdin/stdout/stderr with close-on-exec enabled.
  - `fchmod()` — Enforces `0600` permissions on the history file even if it pre-existed with looser permissions.
  - `chdir()` / `getcwd()` — Reads and changes the shell process's working directory.
  - `setpgid()` / `getpgrp()` / `tcgetpgrp()` / `tcsetpgrp()` — Manages process groups and foreground terminal ownership for job control.
  - `sigaction()` / `signal()` / `kill()` — Handles `SIGINT`, ignores job-control signals in the shell itself, and delivers `SIGCONT` for `fg`/`bg`.
  - `tcgetattr()` / `tcsetattr()` / `isatty()` — Detects interactive terminals and toggles raw mode for line editing.

#### **CMake (≥ 3.16) & Ninja**
- **What it is:** CMake is a cross-platform build-system generator; Ninja is a fast, minimal build executor used in Linux CI.
- **Role in MiniShell:** Organizes core shell code into a static library (`minishell_core`) linked by both the `minishell` executable and the `minishell_tests` binary—keeping test builds clean and fast. Exposes options `MINISHELL_BUILD_TESTS`, `MINISHELL_ENABLE_SANITIZERS`, and `MINISHELL_WARNINGS_AS_ERRORS`, and intentionally emits a clear error if run with a non-POSIX Windows toolchain so users are guided straight to WSL.

#### **GoogleTest (v1.15.2 / system `libgtest-dev`)**
- **What it is:** Google's C++ unit and integration testing framework.
- **Role in MiniShell:** Drives `31` automated tests discovered via `gtest_discover_tests()` and executed by `ctest`. Uses `find_package(GTest QUIET)` to prefer a preinstalled system package (offline-friendly) and falls back to `FetchContent` when unavailable. Uses `CaptureStdout()` / `CaptureStderr()` for built-in verification and spawns real `minishell` child processes over pipes in `test_integration.cpp`.

#### **AddressSanitizer, UndefinedBehaviorSanitizer & LeakSanitizer (ASan / UBSan / LSan)**
- **What they are:** Compiler-instrumented runtime detectors built into GCC and Clang.
- **Role in MiniShell:** Enabled in `Native CI` (`g++` job) with `-fsanitize=address,undefined -fno-omit-frame-pointer -g` and `ASAN_OPTIONS=detect_leaks=1:abort_on_error=1`, `UBSAN_OPTIONS=print_stacktrace=1:halt_on_error=1`. They fail the build on any heap overflow, use-after-free, signed-integer overflow, null dereference, or memory leak during tests.

#### **clang-format**
- **What it is:** Automated C++ code formatter configured via `.clang-format` (LLVM base style, 4-space indent, 100-column limit, sorted includes, left-aligned pointers/references).

---

### Web Application

#### **React 18**
- **What it is:** Component-based UI library for building interactive browser interfaces declaratively.
- **Role in MiniShell:** Powers the 5-page interface, stateful shell session hook (`useShellSession`), interactive architecture inspector, collapsible mobile sidebar, toast notifications, and accessible navigation. Uses lightweight History API routing (`pushState` + `popstate`) in `App.tsx`—avoiding an unnecessary router dependency for 5 static routes.

#### **TypeScript 5.6 (Strict Mode)**
- **What it is:** Statically typed superset of JavaScript that catches type mismatches at compile time.
- **Role in MiniShell:** Configured with `strict: true`, `noUnusedLocals: true`, `noUnusedParameters: true`, and `noFallthroughCasesInSwitch: true`. Crucially, TypeScript lets `web/src/simulator/` model the exact same `WordPart`, `Token`, `SimpleCommand`, `Pipeline`, and `RedirectionKind` structures used in `native/include/minishell/types.hpp`.
- **Two TS configs for clean builds:** `tsconfig.app.json` checks both `src/` and `tests/unit/` (including `../fixtures/shared_cases.json`), while `tsconfig.build.json` checks only `src/` so standalone Vercel uploads of `web/` build cleanly without needing parent folders.

#### **Vite 6**
- **What it is:** Fast frontend dev server (native ES modules + HMR) and Rollup-based production bundler.
- **Role in MiniShell:** Serves instant local reloads (`npm run dev`), allows importing `fixtures/shared_cases.json` in tests (`server.fs.allow: ['..']`), and outputs optimized static assets to `web/dist/`.

#### **xterm.js (`@xterm/xterm` 5.5 + `@xterm/addon-fit` 0.10)**
- **What it is:** The production browser terminal emulator used in tools like VS Code.
- **Role in MiniShell:** Renders a true ANSI-capable terminal in `TerminalView.tsx` with cursor blink, color codes (cyan prompt, red stderr, gray banner), copy/paste, scrollback, and automatic viewport fitting via `ResizeObserver`. Paired with an accessible command input bar so mobile virtual keyboards can submit commands cleanly.

#### **Lucide React (`lucide-react` 0.469)**
- **What it is:** Consistent, crisp open-source SVG icon set with tree-shaking.
- **Role in MiniShell:** Provides UI icons for navigation, copy/clear/reset controls, keyboard help, architecture arrows, and feature cards.

#### **Custom CSS Variables & Responsive Styles**
- **What it is:** Zero-runtime design token system (`tokens.css`, `global.css`, `layout.css`) instead of a heavy CSS framework.
- **Role in MiniShell:** Encodes the exact palette (`#0B0F17` background, `#111827` surface, `#182233` elevated surface, `#263449` border, `#38BDF8` accent, `#34D399` success, `#FBBF24` warning, `#FB7185` error), typography scale (`Inter` + `JetBrains Mono`), spacing grid (`4px–64px`), focus states, and `@media (prefers-reduced-motion: reduce)`.

---

### Testing, Quality & Deployment

| Tool | Role in MiniShell |
| --- | --- |
| **Vitest 2.1** | Runs 37 fast unit tests in Node (`tests/unit/`) verifying the TS lexer, parser, virtual filesystem, simulator behavior, and `fixtures/shared_cases.json`. |
| **Playwright 1.49** | Launches real headless Chromium to test page navigation, interactive command execution, example buttons, keyboard help, session reset, and zero horizontal overflow across `375px`, `768px`, `1024px`, and `1440px`. |
| **ESLint 9** | Flat-config linter enforcing TypeScript, React Hooks, and React Refresh rules (`0` errors, `0` warnings). |
| **GitHub Actions** | Runs 3 workflows: `Native CI` (GCC ASan/UBSan + Clang), `Web CI` (typecheck, lint, Vitest, build, Playwright), and `Release Native Binary` (on `v*` tags). |
| **GitHub Releases** | Publishes tagged `minishell-v1.0.0-linux-x86_64.tar.gz` archives alongside SHA-256 checksums (`sha256sum`), `LICENSE`, and `README.md`. |
| **Vercel** | Hosts the static `web/dist` production bundle at `https://minishell-playground.vercel.app` with SPA fallback rewrites and HTTP security headers defined in `web/vercel.json`. No Docker or backend server required. |

---

## Glossary of Technical Terms & Definitions

### Operating System & POSIX Concepts

| Term | Plain-English Definition |
| --- | --- |
| **POSIX** | *Portable Operating System Interface*—a family of standards ensuring Unix-like OSes (Linux, macOS, WSL) expose consistent system calls for processes, files, pipes, and signals. |
| **System Call (Syscall)** | A controlled request from a user program into the OS kernel to perform privileged operations (like spawning a process, opening a file, or creating a pipe). |
| **Process** | A running instance of a program with its own virtual memory, environment variables, current working directory, and open file descriptors. |
| **PID / PPID** | *Process ID* (unique numeric identifier assigned to a running process by the kernel) and *Parent Process ID* (the PID of the process that forked it). |
| **Process Group (`PGID`)** | A collection of related processes (for example, all stages of `cat \| sort \| uniq`) that can receive signals or own the controlling terminal together. |
| **File Descriptor (`fd`)** | A small non-negative integer referencing an open file, pipe, or terminal in a process's descriptor table. Every Unix process starts with `0` (**stdin**), `1` (**stdout**), and `2` (**stderr**). |
| **stdin / stdout / stderr** | Standard input (`fd 0`, where input is read), standard output (`fd 1`, where normal output goes), and standard error (`fd 2`, where diagnostic/error messages go). |
| **Pipe (`pipe()`)** | An in-memory unidirectional byte channel managed by the kernel. Data written to the write end (`fd[1]`) is read in FIFO order from the read end (`fd[0]`). |
| **EOF** | *End of File*—a condition telling a reader that no more bytes will ever arrive. On a pipe, EOF is sent only when **every** process holding the write end closes it. On a terminal, `Ctrl+D` sends EOF on an empty line. |
| **`fork()`** | Creates a nearly identical child process duplicating the parent's memory and open descriptors. Returns `0` inside the child and the child's PID inside the parent. |
| **`execvp()`** | Replaces the current process's code and memory with a new executable located via `PATH`. Only returns if execution fails (e.g., command not found or permission denied). |
| **`waitpid()`** | Suspends (or polls with `WNOHANG`) the parent until a child changes state (exits, is killed by a signal, or stops). Also releases the child's kernel entry. |
| **`EINTR`** | Error code (*Interrupted System Call*) returned when a blocking syscall like `waitpid()` or `read()` is interrupted by a signal. MiniShell wraps `waitpid` in `waitpid_retry()` to resume safely. |
| **Zombie Process** | A terminated child process whose exit status has not yet been collected ("reaped") by its parent via `waitpid()`. It consumes no CPU but holds a process-table slot until reaped. |
| **Orphan Process** | A running child whose parent exited first; Unix reparents it to PID 1 (`init`/systemd) so it can eventually be reaped. |
| **Exit Status** | An integer (`0–255`) returned when a command finishes, stored in `$?`. By POSIX convention: `0` = success, `1`/`2` = general/syntax error, `126` = permission denied/not executable, `127` = command not found, `128 + N` = killed by signal `N`. |
| **Signal** | An asynchronous software interrupt delivered by the kernel to notify a process of an event (e.g., `SIGINT` on `Ctrl+C`, `SIGTSTP` on `Ctrl+Z`, `SIGCONT` to resume, `SIGQUIT` on `Ctrl+\`). |
| **`SIG_DFL` / `SIG_IGN`** | Signal dispositions meaning "use the kernel's default action" vs "ignore this signal." MiniShell ignores interactive job-control signals itself and resets children to `SIG_DFL` before `execvp()`. |
| **`dup2(oldfd, newfd)`** | Makes `newfd` point to the same underlying open file/pipe as `oldfd`, closing `newfd` first if it was open. This is the core primitive behind pipelines and redirections. |
| **`F_DUPFD_CLOEXEC`** | A `fcntl()` flag that duplicates a descriptor while marking the copy *close-on-exec*, ensuring saved built-in descriptors do not accidentally leak into child processes. |
| **`termios` / Raw Mode** | The POSIX terminal I/O interface. In normal *canonical mode*, the OS buffers input until `Enter`. In *raw mode*, the shell reads every single keypress immediately to support arrow keys, Delete, and `Ctrl+R`. |
| **Permissions (`0644` / `0600`)** | Octal Unix file mode bits for `owner / group / others`. `0644` means owner read+write, everyone else read-only (redirection files). `0600` means owner read+write only, nobody else allowed (history file). |

### Shell & Language Internals

| Term | Plain-English Definition |
| --- | --- |
| **REPL** | *Read–Eval–Print Loop*: the continuous prompt cycle reading input, evaluating it, displaying output, and looping until `exit` or `EOF`. |
| **Lexer (Tokenizer)** | The first analysis phase that scans raw characters and groups them into meaningful units called *tokens* (words, `|`, `>`, `2>`, `&`, `;`) while handling quotes, escapes, and comments. |
| **Parser** | The second phase that checks token order against grammar rules and builds a tree/structure representing commands, pipelines, redirections, and sequential lists. |
| **AST** | *Abstract Syntax Tree*—the structured in-memory representation produced by the parser (`CommandList → Pipeline → SimpleCommand`). |
| **`WordPart`** | MiniShell's internal representation of one contiguous slice of a word token paired with an `expandable` boolean, preventing variable expansion inside single quotes or escaped characters. |
| **Variable Expansion** | Substituting `$VAR`, `${VAR}`, `$?`, or `$$` with their runtime values before executing a command. |
| **Built-in Command** | A command implemented inside the shell itself (`cd`, `export`, `unset`, `exit`, etc.) because a child process cannot modify the parent shell's working directory or environment. |
| **External Command** | Any standalone executable stored on disk (like `/bin/ls`, `/usr/bin/sort`, `/usr/bin/grep`) launched via `fork()` + `execvp()`. |
| **Subshell** | A child process running a copy of the shell's state. Changes to `cd` or `export` inside a pipeline stage happen in a forked child and do not affect the parent shell. |
| **Redirection** | Changing where a command reads stdin or writes stdout/stderr (`<`, `>`, `>>`, `2>`, `2>>`). |
| **Job Control** | Managing foreground and background command groups with `&`, `jobs`, `fg`, and `bg`. |

### C++ Safety, Web & DevOps Terms

| Term | Plain-English Definition |
| --- | --- |
| **RAII** | *Resource Acquisition Is Initialization*—a C++ idiom where resources (file descriptors, terminal modes) are acquired in a constructor and automatically released in the destructor when leaving scope. |
| **ASan / UBSan / LSan** | Runtime compiler sanitizers detecting memory corruption (*AddressSanitizer*), undefined C++ behavior (*UndefinedBehaviorSanitizer*), and leaked heap allocations (*LeakSanitizer*). |
| **Virtual Filesystem (VFS)** | An in-memory tree of JavaScript `Map` objects (`web/src/simulator/vfs.ts`) mimicking folders and files inside the browser without touching your real hard drive. |
| **CSP** | *Content Security Policy*—an HTTP response header telling browsers which scripts, styles, fonts, and connections are allowed to load, mitigating XSS attacks. |
| **SPA Rewrite** | *Single-Page Application* routing rule in `vercel.json` ensuring refreshing routes like `/playground` or `/architecture` serves `index.html` instead of a 404. |
| **WSL** | *Windows Subsystem for Linux*—Microsoft's built-in Linux environment on Windows, allowing native POSIX compilation without dual-booting or Docker. |
| **CI/CD** | *Continuous Integration / Continuous Delivery*—automated pipelines (GitHub Actions) that build, lint, test, and package binaries on every push or release tag. |
| **SHA-256 Checksum** | A cryptographic hash published alongside the release tarball (`*.sha256`) so users can verify the downloaded binary was not corrupted or tampered with. |
| **Lockfile (`package-lock.json`)** | Pins exact dependency versions and integrity hashes so `npm ci` installs identical packages locally and in CI. |

---

## Installation, Build & Testing

### Prerequisites
- **Native shell:** Linux or macOS (or Windows with WSL Ubuntu/Debian), CMake ≥ 3.16, GCC ≥ 10 or Clang ≥ 12.
- **Web playground:** Node.js ≥ 20 and npm ≥ 10.
- **Docker is not required.**

### Windows Setup (WSL)

Because the native shell depends directly on POSIX system calls, build and run it inside WSL on Windows:

```powershell
# Run in an elevated PowerShell window
wsl --install -d Ubuntu
```

After restarting and finishing Ubuntu setup, install the C++ toolchain inside WSL:

```bash
sudo apt update
sudo apt install -y build-essential cmake git clang-format libgtest-dev
```

### Build & Test Native Shell (Linux / macOS / WSL)

```bash
cmake -S . -B build
cmake --build build
ctest --test-dir build --output-on-failure
./build/minishell
```

Run with sanitizers and warnings treated as errors (matches Linux CI):

```bash
cmake -S . -B build-asan \
  -DMINISHELL_ENABLE_SANITIZERS=ON \
  -DMINISHELL_WARNINGS_AS_ERRORS=ON
cmake --build build-asan
ctest --test-dir build-asan --output-on-failure
```

Execute a single command non-interactively:

```bash
./build/minishell -c "export PROJECT=MiniShell; echo \$PROJECT"
```

### Web Development & Verification

```bash
cd web
npm ci
npm run dev        # Start local dev server
npm run typecheck  # Type-check src/ and tests/unit/
npm run lint       # ESLint check
npm test           # Vitest unit tests (37 tests)
npm run build      # Type-check src/ + Vite production build
npm run test:e2e   # Playwright Chromium smoke & responsive tests
```

---

## Frequently Asked Questions (FAQ)

### 1. Does the native C++ shell run directly on Windows Command Prompt or PowerShell?
No—by design, it relies on real POSIX system calls (`fork`, `execvp`, `pipe`, `dup2`, `waitpid`, `termios`) that do not exist natively in Win32. `CMakeLists.txt` fails early with an instructional message if invoked with a Windows compiler. On Windows, install Ubuntu via WSL (`wsl --install -d Ubuntu`) and build normally inside Linux.

### 2. Is the browser playground running real Linux or sending my commands to a server?
No. The web playground runs a **deterministic TypeScript simulator** completely inside your browser tab against an in-memory virtual filesystem (`web/src/simulator/vfs.ts`). Commands never leave your browser, never touch a server, and never call `eval` or `new Function`. That is why unsupported commands return a helpful message telling you to run `help` or build the native C++17 shell.

### 3. Why didn't you host a Docker container or real remote shell for the playground?
Exposing an arbitrary shell on the public internet introduces major security exposure (remote code execution, abuse, container escape risks), operational complexity, and continuous hosting cost. A browser-local simulator gives recruiters and students instant, zero-latency, safe access at zero hosting cost—and the project explicitly avoids requiring Docker.

### 4. Why C++17 instead of plain C or Rust?
Plain C works well for classic tutorials (like Stephen Brennan's `lsh`), but C++17 provides `RAII` (`UniqueFd`, `FdGuard`, `RawModeGuard`), `std::string`, `std::string_view`, `std::optional`, and `std::vector` with zero runtime overhead and direct compatibility with POSIX C headers. That keeps the code concise, readable, and leak-free without obscuring the underlying operating-system concepts.

### 5. Why do `cd`, `export`, and `unset` have to be built-in commands?
Each process in Unix has its own private working directory and environment table. If `cd` were an external executable run inside a forked child, the child would change *its own* directory and immediately exit—leaving your shell right where it started. Executing single foreground built-ins directly inside the parent shell process is the only way those changes persist.

### 6. What happens if I run `cd ..` or `export X=1` inside a pipeline?
Like Bash, every stage of a pipeline runs inside a forked child process (a subshell). Therefore `cd` or `export` inside a pipeline executes safely inside that child without mutating the parent shell's working directory or environment.

### 7. Why does Unix separate `fork()` and `execvp()` instead of having one `spawn()` call?
The gap between `fork()` and `execvp()` is what makes Unix shells so flexible. Inside the child—*after* `fork()` but *before* `execvp()`—the shell can set up process groups (`setpgid`), restore signal handlers (`SIG_DFL`), wire pipe descriptors (`dup2`), close unused pipe ends, and apply file redirections (`<`, `>`, `2>`) without affecting the parent shell at all.

### 8. How does MiniShell prevent zombie processes?
Every foreground command waits on all spawned PIDs via `waitpid_retry()` (looping cleanly if interrupted by `EINTR`). Every background job (`&`) is tracked in `JobTable` and polled non-blockingly with `waitpid(..., WNOHANG | WUNTRACED | WCONTINUED)` before every prompt and whenever you run `jobs`.

### 9. What is the difference between `>`, `>>`, and `2>`?
- `>` redirects **stdout** (`fd 1`) to a file, creating it if missing or **overwriting** (truncating) existing contents.
- `>>` redirects **stdout** (`fd 1`) to a file, **appending** to the end.
- `2>` redirects **stderr** (`fd 2`) to a file (truncating), leaving normal stdout untouched. (`2>>` appends stderr.)
- `<` redirects **stdin** (`fd 0`) so a command reads its input from a file instead of the terminal.

### 10. What happens when I press `Ctrl+C` (`SIGINT`)?
The shell installs a `SIGINT` handler via `sigaction()` (with `sa_flags = 0` so `read()` is interrupted instead of auto-restarted). Pressing `Ctrl+C` at an empty or half-typed prompt prints `^C` and cancels only that line without exiting MiniShell. Foreground child processes reset `SIGINT` to `SIG_DFL`, so `Ctrl+C` terminates the running child normally.

### 11. Why does `fixtures/shared_cases.json` exist?
Because the project maintains two implementations of the shared shell language (native C++17 and browser TypeScript), it is easy for quoting, escaping, or syntax-error rules to drift apart over time. `fixtures/shared_cases.json` acts as a shared contract verified by both C++ GoogleTest (`test_shared_fixtures.cpp`) and Web Vitest (`shared_fixtures.test.ts`).

### 12. How does MiniShell handle secrets in command history?
It applies two layers of protection:
1. Any line starting with whitespace or containing common secret markers (`PASSWORD=`, `PASSWD=`, `SECRET=`, `API_KEY=`, `ACCESS_TOKEN=`, `TOKEN=`) is skipped and never recorded in memory or written to disk.
2. The history file (`~/.minishell_history`) is created and forced to mode `0600` (`fchmod`) so other local users on the machine cannot read it.

### 13. How does MiniShell differ from Bash or Zsh?
MiniShell intentionally implements a focused, readable core suitable for learning and systems engineering review. It covers lexing, quoting, escapes, variable expansion, 13 built-ins, external commands, multi-stage pipelines, redirection (`<`, `>`, `>>`, `2>`, `2>>`), history, signals, and basic job control—but does not yet implement globbing (`*`, `?`), `&&`/`||`, `2>&1`, heredocs (`<<`), command substitution (`$(...)`), or scripting constructs (`if`, `for`, functions).

### 14. Can I download a prebuilt Linux binary instead of compiling from source?
Yes. Every version tag triggers `.github/workflows/release.yml`, which builds on Ubuntu Linux, runs the full CTest suite, packages the binary with `LICENSE` and `README.md`, generates a SHA-256 checksum, and publishes it to [GitHub Releases](https://github.com/Gunjannnn30/minishell/releases/tag/v1.0.0).

---

## Security Model

- **Native shell:** Commands executed inside native MiniShell run with the invoking user's OS privileges (the same model as Bash or Zsh). Input is strictly parsed before execution, descriptors use RAII wrappers, history files use `0600` permissions with secret filtering, and CI checks memory/UB safety with ASan/UBSan/LSan.
- **Browser playground:** Zero backend execution, zero `eval`, no secrets in frontend code, output rendered strictly through xterm.js or escaped React JSX, locked dependencies (`package-lock.json`), and strict security headers (`Content-Security-Policy`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`) configured in `web/vercel.json`.

See [docs/security.md](docs/security.md) for full details and explicit non-claims.

---

## Documentation

- [Architecture](docs/architecture.md) — Module responsibilities and pipeline design
- [Supported Commands](docs/commands.md) — Native built-ins vs browser simulator subset
- [Development & WSL Guide](docs/development.md) — Setup, sanitizers, testing, and troubleshooting
- [Security Considerations](docs/security.md) — Native and browser threat-model notes
- [Product & Engineering Case Study](docs/product-case-study.md) — Goals, user stories, ADRs, trade-offs, and roadmap

---

## Known Limitations

- No glob expansion (`*`, `?`), logical operators (`&&`, `||`), `2>&1`, heredocs (`<<`), command substitution (`$(...)`), or scripting loops/conditionals (`if`, `for`, functions).
- Browser playground simulates a curated command subset in memory and does not run real OS binaries or spawn real OS processes.
- Full tty job control (`tcsetpgrp`, raw-mode line editing) applies only when running natively inside an interactive terminal.

## Roadmap

1. **P1:** Logical operators (`&&`, `||`) and `2>&1` stderr-to-stdout duplication.
2. **P2:** Glob expansion (`*`, `?`) and interactive tab completion.
3. **P3:** Command substitution `$(...)` and heredocs (`<<`).

## License

Licensed under the [MIT License](LICENSE).
