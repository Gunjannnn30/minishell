import type { ExpandedCommand, ProcessNode } from '../types/shell';

const BUILTIN_NAMES = new Set([
  'cd',
  'pwd',
  'exit',
  'echo',
  'history',
  'clear',
  'export',
  'unset',
  'env',
  'help',
  'jobs',
  'fg',
  'bg',
]);

let pidCounter = 4100;

export function nextSimulatedPid(): number {
  pidCounter += 1;
  if (pidCounter > 4999) pidCounter = 4101;
  return pidCounter;
}

export function buildProcessTree(commands: ExpandedCommand[], background: boolean): ProcessNode | null {
  if (commands.length === 0) return null;

  const shellPid = 1042;
  const children: ProcessNode[] = [];

  if (commands.length === 1) {
    const cmd = commands[0];
    const name = cmd.args[0] ?? '(redirect)';
    const isBuiltin = BUILTIN_NAMES.has(name) && !background;

    const childNode: ProcessNode = {
      id: `stage-0`,
      pid: isBuiltin ? shellPid : nextSimulatedPid(),
      label: cmd.args.length > 0 ? cmd.args.join(' ') : '(redirection only)',
      role: isBuiltin ? 'builtin' : 'process',
      detail: isBuiltin
        ? `Executed directly inside MiniShell so state changes persist in PID ${shellPid}.`
        : background
          ? 'Spawned in a new process group and tracked in JobTable without blocking the prompt.'
          : `Cloned via fork(), replaced via execvp("${name}", argv), and reaped with waitpid().`,
      syscalls: isBuiltin
        ? cmd.redirections.length > 0
          ? ['fcntl(F_DUPFD_CLOEXEC)', 'open()', 'dup2()', 'restore fd']
          : ['in-process dispatch']
        : background
          ? ['fork()', 'setpgid()', 'execvp()', 'waitpid(WNOHANG)']
          : ['fork()', 'setpgid()', 'execvp()', 'waitpid(WUNTRACED)'],
      children: [],
    };

    for (let r = 0; r < cmd.redirections.length; r += 1) {
      const redir = cmd.redirections[r];
      const op =
        redir.kind === 'in'
          ? '<'
          : redir.kind === 'out_trunc'
            ? '>'
            : redir.kind === 'out_append'
              ? '>>'
              : redir.kind === 'err_trunc'
                ? '2>'
                : '2>>';
      const fdLabel =
        redir.kind === 'in'
          ? 'fd 0 (stdin)'
          : redir.kind.startsWith('err')
            ? 'fd 2 (stderr)'
            : 'fd 1 (stdout)';
      childNode.children!.push({
        id: `redir-0-${r}`,
        pid: childNode.pid,
        label: `${op} ${redir.target}`,
        role: 'file',
        detail: `Redirects ${fdLabel} to ${redir.target}.`,
        syscalls: ['open()', 'dup2()', 'close()'],
      });
    }

    children.push(childNode);
  } else {
    for (let i = 0; i < commands.length; i += 1) {
      const cmd = commands[i];
      const name = cmd.args[0] ?? '(empty)';
      const pid = nextSimulatedPid();
      const stageSyscalls: string[] = ['fork()', 'setpgid()'];
      if (i > 0) stageSyscalls.push('dup2(pipe_prev[0], 0)');
      if (i < commands.length - 1) stageSyscalls.push('dup2(pipe_next[1], 1)');
      stageSyscalls.push('close(all pipe fds)', BUILTIN_NAMES.has(name) ? 'builtin()' : 'execvp()');

      const redirChildren: ProcessNode[] = cmd.redirections.map((redir, rIdx) => ({
        id: `redir-${i}-${rIdx}`,
        pid,
        label: `${redir.kind === 'in' ? '<' : redir.kind.startsWith('err') ? '2>' : '>'} ${redir.target}`,
        role: 'file',
        detail: `Overrides stream descriptor for stage ${i + 1}.`,
        syscalls: ['open()', 'dup2()', 'close()'],
      }));

      children.push({
        id: `stage-${i}`,
        pid,
        label: cmd.args.join(' '),
        role: 'process',
        detail: `Pipeline stage ${i + 1} of ${commands.length} running concurrently in the shared process group.`,
        syscalls: stageSyscalls,
        children: redirChildren,
      });

      if (i < commands.length - 1) {
        children.push({
          id: `pipe-${i}`,
          pid: shellPid,
          label: `pipe #${i + 1}`,
          role: 'pipe',
          detail: `Kernel ring buffer connecting stage ${i + 1} stdout (fd 1) to stage ${i + 2} stdin (fd 0).`,
          syscalls: ['pipe(fd[2])'],
        });
      }
    }
  }

  return {
    id: 'shell-root',
    pid: shellPid,
    label: 'minishell (parent)',
    role: 'shell',
    detail:
      commands.length > 1
        ? `Creates ${commands.length - 1} pipe(s), spawns ${commands.length} children, closes parent pipe ends, and waits for all stages.`
        : 'Reads line, tokenizes, parses AST, expands variables, and dispatches execution.',
    syscalls:
      commands.length > 1
        ? ['pipe()', 'fork() × ' + commands.length, 'close()', background ? 'waitpid(WNOHANG)' : 'waitpid()']
        : ['read()', 'lex()', 'parse()', 'expand()'],
    children,
  };
}

export function describeExecution(commands: ExpandedCommand[], background: boolean): string {
  if (commands.length === 0) return 'Empty command — prompt returns immediately.';
  if (commands.length > 1) {
    const names = commands.map((c) => c.args[0] ?? '?').join(' → ');
    return `Multi-stage pipeline (${names}): allocates ${commands.length - 1} kernel pipe(s), forks ${commands.length} child processes, wires stdout→stdin with dup2(), closes unused pipe descriptors so EOF propagates cleanly, and ${background ? 'tracks them as a background job.' : 'waits for every stage to prevent zombies.'}`;
  }

  const cmd = commands[0];
  const name = cmd.args[0] ?? '';
  const hasRedir = cmd.redirections.length > 0;
  const redirNote = hasRedir
    ? ` Redirections (${cmd.redirections.map((r) => r.target).join(', ')}) are applied with open() + dup2() and restored safely.`
    : '';

  if (BUILTIN_NAMES.has(name) && !background) {
    return `Built-in command "${name}" runs inside the MiniShell process itself so directory changes, variables, and job state persist across commands.${redirNote}`;
  }
  if (background) {
    return `Background execution (&): forks "${name}" into its own process group, records a job ID in JobTable, and returns the prompt immediately.${redirNote}`;
  }
  return `External-style command "${name}": in the native C++ shell, MiniShell calls fork(), execvp(), and waitpid() to run the program in a child process.${redirNote}`;
}
