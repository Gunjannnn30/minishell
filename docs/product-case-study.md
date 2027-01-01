# Product & Engineering Case Study — MiniShell

## Problem Statement

Evaluating a systems programming project usually requires cloning a repository, installing a Linux C++ toolchain, compiling, and running manual commands. Conversely, exposing a real server-side shell on the public internet introduces unacceptable remote-code-execution risk and operational cost.

## Product Vision

Deliver both a clean, verifiable **C++17 POSIX shell** and a **zero-install interactive web playground** that lets learners and technical recruiters experience parsing, pipelines, redirection, variables, and process-tree execution immediately.

## Target Users

1. **Computer science students** learning operating-system concepts (`fork`, `execvp`, `pipe`, `dup2`, `waitpid`).
2. **Developers** studying modular lexer/parser/executor design.
3. **Technical recruiters & hiring managers** evaluating engineering rigor quickly via a live URL.

## User Stories

- As a **learner**, I want to run a multi-stage pipeline and understand how descriptors and child processes connect.
- As a **developer**, I want reproducible CMake commands, WSL instructions, and sanitizer-backed tests to build the native shell locally.
- As a **recruiter**, I want to reach a working live demo immediately from the landing page and read real architectural trade-offs.

## Success Criteria

- Native shell builds cleanly with strict warnings and passes unit + integration tests in Linux CI.
- Playground executes documented exercises safely in the browser via xterm.js.
- Visitors can reach the playground in one click from the overview screen.
- Documentation accurately describes implemented features, architecture, and limitations without fabricated metrics.
- Public deployment loads cleanly on both desktop and mobile viewports (375px–1440px).

## Key Architecture Decisions (ADRs)

### ADR-001: Per-segment `WordPart` expandability
Each word token stores `{ text, expandable }` segments instead of using sentinel bytes. This avoids delimiter collisions and cleanly handles mixed tokens like `pre"$USER"'$USER'post`.

### ADR-002: RAII file descriptor wrappers (`UniqueFd` / `FdGuard`)
All POSIX descriptors for pipes, redirections, and built-in save/restore paths are owned by non-copyable RAII wrappers, preventing descriptor leaks and ensuring EOF propagation across pipelines.

### ADR-003: Browser-local deterministic TypeScript simulator
Instead of hosting a container shell backend, the web playground mirrors the C++ lexer, parser, and expander in TypeScript against an in-memory virtual filesystem. Trade-off: limited command subset, in exchange for zero RCE risk, instant response, and free static hosting.

### ADR-004: Shared cross-runtime test fixtures
`fixtures/shared_cases.json` defines lexer, expansion, and syntax-error cases verified in both GoogleTest and Vitest so native and browser behavior stay synchronized.

## Trade-offs & Lessons Learned

- Writing the browser simulator alongside the native engine surfaced subtle edge cases early (e.g., recognizing `2>` only at the start of an unquoted token, preserving empty quoted strings `""`, and closing all parent pipe ends before `waitpid`).
- Separating `jobs` / `termios` interactive logic from non-interactive stdin made automated integration tests reliable without requiring a pseudoterminal harness.

## Prioritized Roadmap

- **P1**: Logical operators (`&&`, `||`) and `2>&1` stderr-to-stdout duplication.
- **P2**: Filename globbing (`*`, `?`) and interactive tab completion.
- **P3**: Command substitution `$(...)` and heredocs (`<<`).
