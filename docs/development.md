# Development & Building Guide

## Prerequisites

- **Native shell**: Linux or macOS (or Windows with WSL Ubuntu/Debian), CMake ≥ 3.16, GCC ≥ 10 or Clang ≥ 12.
- **Web app**: Node.js ≥ 20 and npm ≥ 10.
- **Docker is not required.**

## Windows Setup (WSL)

MiniShell's native executable depends on POSIX system calls (`fork`, `execvp`, `pipe`, `dup2`, `waitpid`, `termios`). On Windows, build and run it inside WSL:

```powershell
# Run in an elevated PowerShell prompt
wsl --install -d Ubuntu
```

After restarting and completing Ubuntu setup, install the C++ toolchain inside WSL:

```bash
sudo apt update
sudo apt install -y build-essential cmake git clang-format libgtest-dev
```

## Building the Native Shell

```bash
cmake -S . -B build
cmake --build build
ctest --test-dir build --output-on-failure
./build/minishell
```

### Sanitizer & Strict Warning Build

```bash
cmake -S . -B build-asan \
  -DMINISHELL_ENABLE_SANITIZERS=ON \
  -DMINISHELL_WARNINGS_AS_ERRORS=ON
cmake --build build-asan
ctest --test-dir build-asan --output-on-failure
```

### Single Command Mode

```bash
./build/minishell -c "export X=MiniShell; echo \$X | wc -c"
```

## Web Playground Development

```bash
cd web
npm ci
npm run dev
```

### Verification Commands

```bash
cd web
npm run typecheck
npm run lint
npm test
npm run build
npm run test:e2e
```

## Troubleshooting

- **`CMake Error: MiniShell's native executable requires POSIX system calls`**: You configured CMake with a Windows toolchain (MSVC/MinGW). Run CMake inside WSL instead.
- **GoogleTest offline failure**: Install `libgtest-dev` via your package manager so CMake uses the local installation instead of FetchContent.
- **Playwright browsers missing**: Run `npx playwright install chromium` inside `web/`.
