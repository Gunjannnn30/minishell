# MiniShell

A C++17 Unix-style command-line shell with real POSIX process execution, multi-stage pipelines, stream redirection, environment variables, job control, and a zero-install interactive browser playground.

## Links

- **Repository**: https://github.com/Gunjannnn30/minishell
- **Live Playground**: *(deployed via Vercel — updated upon verification)*
- **Releases**: https://github.com/Gunjannnn30/minishell/releases

## Screenshots

### Overview
![MiniShell Overview](docs/images/overview.png)

### Interactive Playground
![MiniShell Interactive Playground](docs/images/playground.png)

### Architecture Flow
![MiniShell Architecture](docs/images/architecture.png)

### Mobile Playground (375px)
<img src="docs/images/mobile-playground.png" alt="MiniShell Mobile Playground" width="320" />

## Features

### Native C++17 Shell (`native/`)
- **Modular architecture**: separate lexer, parser, environment expander, executor, built-ins, pipeline runner, redirection handler, history manager, and job table.
- **Built-in commands**: `cd`, `pwd`, `exit`, `echo`, `history`, `clear`, `export`, `unset`, `env`, `help`, `jobs`, `fg`, `bg`.
- **External commands**: POSIX `fork()`, `execvp()`, `waitpid()` with `EINTR` retries, exit status mapping (`126`/`127`/`128+sig`), and child cleanup to prevent zombies.
- **Pipelines**: arbitrary multi-stage pipelines using `pipe()` and `dup2()` with deterministic descriptor closure via RAII `UniqueFd`.
- **Redirection**: `<`, `>`, `>>`, `2>`, and `2>>` with `0644` file permissions and `FdGuard` save/restore for built-ins.
- **Variables & quoting**: single quotes, double quotes, backslash escapes, `$VAR`, `${VAR}`, `$?`, and `$$` tracked per `WordPart` segment.
- **Signals & job control**: Ctrl+C handling, background execution with `&`, process groups (`setpgid`, `tcsetpgrp`), `jobs`, `fg`, and `bg`.
- **History**: persistent `~/.minishell_history` (`0600` permissions), configurable `HISTSIZE`, Up/Down navigation, `Ctrl+R` reverse search, and sensitive-input filtering.

### Interactive Web Playground (`web/`)
- Built with **React 18**, **TypeScript**, **Vite**, **xterm.js**, and **Lucide icons**.
- Deterministic, browser-local TypeScript shell simulator with an in-memory virtual filesystem.
- Categorized Command Library (`Basics`, `Pipelines`, `Redirection`, `Variables`, `Processes`), command explanation panel, and educational POSIX process tree visualizer.
- No backend command execution, no `eval`, no Docker required, and CSP security headers configured in `web/vercel.json`.

## Architecture

```text
User Input → Lexer → Parser → Command AST & Expansion → Executor → Built-ins / Processes / Pipelines → Output & Exit Status
```

See [docs/architecture.md](docs/architecture.md) for module responsibilities and design decisions.

## Technology Stack

| Layer | Technologies |
| --- | --- |
| Native shell | C++17, CMake, POSIX system calls, GoogleTest, ASan/UBSan |
| Web playground | React, TypeScript, Vite, xterm.js, CSS variables, Vitest, Playwright |
| CI/CD & hosting | GitHub Actions, GitHub Releases, Vercel |

## Installation & Build

### Windows (WSL)

MiniShell's native executable uses POSIX system calls. On Windows, install Ubuntu under WSL:

```powershell
wsl --install -d Ubuntu
```

Then inside Ubuntu:

```bash
sudo apt update
sudo apt install -y build-essential cmake git clang-format libgtest-dev
```

### Native Shell (Linux / macOS / WSL)

```bash
cmake -S . -B build
cmake --build build
ctest --test-dir build --output-on-failure
./build/minishell
```

Single-command mode:

```bash
./build/minishell -c "export PROJECT=MiniShell; echo \$PROJECT"
```

### Web Development

```bash
cd web
npm ci
npm run dev
```

Build and verify the web app:

```bash
cd web
npm run typecheck
npm run lint
npm test
npm run build
npm run test:e2e
```

## Documentation

- [Architecture](docs/architecture.md)
- [Supported Commands](docs/commands.md)
- [Development & WSL Guide](docs/development.md)
- [Security Considerations](docs/security.md)
- [Product & Engineering Case Study](docs/product-case-study.md)

## Known Limitations

- Native shell does not yet implement globbing (`*`, `?`), `&&`/`||`, `2>&1`, heredocs (`<<`), command substitution (`$(...)`), or shell scripting loops/conditionals.
- Browser playground simulates a documented subset of commands in memory and does not execute real OS binaries or host processes.

## Roadmap

1. **P1**: Logical operators (`&&`, `||`) and `2>&1` stream duplication.
2. **P2**: Glob expansion and interactive tab completion.
3. **P3**: Command substitution `$(...)` and heredocs (`<<`).

## License

Licensed under the [MIT License](LICENSE).
