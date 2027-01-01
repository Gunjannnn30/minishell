# Security Considerations

## Native C++ Shell

- **Execution privileges**: Commands executed inside the native MiniShell run with the invoking user's operating-system privileges — identical to Bash or Zsh.
- **Parser & input validation**: All tokens and grammar rules are validated before process creation. Malformed quotes, trailing escapes, invalid redirections, and malformed variable names are rejected cleanly with non-zero status codes.
- **Descriptor hygiene**: Every pipe and opened redirection file descriptor is owned by `UniqueFd` or `FdGuard` (`F_DUPFD_CLOEXEC`) and closed across early returns and child launches.
- **Process cleanup**: Foreground and background children are reaped via `waitpid_retry()` (retrying on `EINTR`) to avoid zombie accumulation.
- **History protection**: The persistent history file (`~/.minishell_history`) is created and enforced with `0600` (owner read/write only) permissions via `open()` and `fchmod()`. Commands starting with whitespace or containing common secret markers (`PASSWORD=`, `PASSWD=`, `SECRET=`, `API_KEY=`, `ACCESS_TOKEN=`, `TOKEN=`) are excluded from history.
- **Memory safety**: Verified in Linux CI with AddressSanitizer and UndefinedBehaviorSanitizer.

## Web Playground

- **No public command execution**: User input never leaves the browser and is never sent to a server or shell endpoint.
- **No dynamic code execution**: The simulator does not use `eval`, `new Function`, or HTML injection.
- **Safe rendering**: Output is rendered via xterm.js (`term.write`) or escaped React JSX nodes.
- **HTTP security headers**: Configured in `web/vercel.json`, including `Content-Security-Policy`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, and `Permissions-Policy`.
- **Dependency hygiene**: Dependencies are locked via `web/package-lock.json` and installed with `npm ci` in CI.

## Non-Claims

MiniShell is an educational systems programming project, not a hardened sandbox or drop-in security replacement for production system shells.
