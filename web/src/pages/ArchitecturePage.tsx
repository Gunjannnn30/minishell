import { useState } from 'react';
import { ArrowDown, FileCode2 } from 'lucide-react';

interface ArchNode {
  id: string;
  title: string;
  subtitle: string;
  responsibility: string;
  input: string;
  output: string;
  file: string;
  decisions: string[];
}

const ARCH_NODES: ArchNode[] = [
  {
    id: 'input',
    title: 'User Input',
    subtitle: 'Interactive REPL & non-interactive stdin',
    responsibility:
      'Reads lines from the terminal (termios raw mode with Up/Down history and Ctrl+R search) or via std::getline() when input is piped or passed with -c.',
    input: 'Keystrokes from tty, script lines from stdin, or argv string after -c.',
    output: 'UTF-8 command string passed directly to the lexer.',
    file: 'native/src/shell.cpp & native/src/history.cpp',
    decisions: [
      'RawModeGuard restores original termios flags on every exit path via RAII.',
      'History file is written with 0600 permissions and skips sensitive patterns.',
      'Non-interactive mode skips terminal ioctls so CI and piped tests stay clean.',
    ],
  },
  {
    id: 'lexer',
    title: 'Lexer',
    subtitle: 'Tokenization, quotes, escapes & operators',
    responsibility:
      'Scans raw characters into typed tokens while tracking whether each contiguous WordPart came from single quotes, double quotes, escapes, or unquoted text.',
    input: 'Raw command line string_view.',
    output: 'LexResult containing vector<Token> or a syntax error with character offset.',
    file: 'native/src/lexer.cpp',
    decisions: [
      'Per-segment expandable flags eliminate fragile sentinel characters for single-quoted variables.',
      '2> and 2>> are recognized only at the start of an unquoted token so foo2>bar stays foo2, >, bar.',
      'Explicit empty quoted arguments ("" and \'\') are preserved as empty word tokens.',
    ],
  },
  {
    id: 'parser',
    title: 'Parser',
    subtitle: 'Recursive descent into pipelines & lists',
    responsibility:
      'Validates grammar rules for semicolons (;), pipes (|), background operators (&), and redirections (<, >, >>, 2>, 2>>), building a structured CommandList.',
    input: 'Ordered vector<Token> from the lexer.',
    output: 'ParseResult containing CommandList (vector<Pipeline>) or diagnostic error.',
    file: 'native/src/parser.cpp',
    decisions: [
      'Rejects leading pipes, trailing pipes, double pipes, and missing redirection filenames immediately with exit status 2.',
      'Keeps redirections attached per SimpleCommand so each pipeline stage controls its own descriptors.',
    ],
  },
  {
    id: 'command',
    title: 'Command Structure & Expansion',
    subtitle: 'Variable expansion into concrete argv',
    responsibility:
      'Expands $VAR, ${VAR}, $?, and $$ only within expandable WordPart segments, producing immutable ExpandedCommand structs right before execution.',
    input: 'SimpleCommand AST nodes + Environment map + last exit status.',
    output: 'ExpandedCommand with argv strings and resolved redirection targets.',
    file: 'native/src/environment.cpp & native/include/minishell/types.hpp',
    decisions: [
      'Expansion happens lazily per pipeline in a command list so `export X=hi; echo $X` sees the newly set value.',
      'Environment validates POSIX identifier names ([A-Za-z_][A-Za-z0-9_]*) before calling setenv()/unsetenv().',
    ],
  },
  {
    id: 'executor',
    title: 'Executor',
    subtitle: 'In-process built-in vs forked execution',
    responsibility:
      'Decides whether a single foreground command is a built-in (executed inside the shell process so cd/export/unset mutate state) or needs child process creation.',
    input: 'CommandList and Shell runtime state.',
    output: 'Integer exit status written to last_status_ ($?).',
    file: 'native/src/executor.cpp & native/src/redirection.cpp',
    decisions: [
      'Single built-ins wrap redirections in FdGuard (F_DUPFD_CLOEXEC) so stdin/stdout/stderr are always restored.',
      'Pipelines and background jobs always fork so subshell state changes never leak back into the parent.',
    ],
  },
  {
    id: 'runtime',
    title: 'Built-ins / Processes / Pipelines',
    subtitle: 'POSIX fork(), pipe(), dup2(), execvp()',
    responsibility:
      'Creates N-1 kernel pipes wrapped in UniqueFd, forks each stage into a shared process group, wires descriptors, resets signals to SIG_DFL, and runs execvp() or built-in logic.',
    input: 'vector<ExpandedCommand>, background flag, and Shell job table.',
    output: 'Running child processes synchronized via waitpid_retry().',
    file: 'native/src/pipeline.cpp & native/src/builtins.cpp & native/src/jobs.cpp',
    decisions: [
      'Parent and children both call close_all_pipes() before exec/wait so downstream readers observe EOF.',
      'setpgid() runs in both parent and child to eliminate race conditions before tcsetpgrp().',
      'waitpid_retry() loops on EINTR and reaps background jobs with WNOHANG to prevent zombies.',
    ],
  },
  {
    id: 'output',
    title: 'Output and Exit Status',
    subtitle: 'Streams, diagnostics & status tracking',
    responsibility:
      'Maps wait statuses to standard POSIX codes (0–255, 126 permission denied, 127 command not found, 128+sig for signaled exits) and returns control to the prompt.',
    input: 'Child exit statuses or built-in return codes.',
    output: 'Terminal output, updated $? variable, and job notifications.',
    file: 'native/src/jobs.cpp & native/src/shell.cpp',
    decisions: [
      'Pipeline exit status mirrors POSIX by returning the rightmost command status.',
      'Flushes C++ stdout/stderr before fork() so buffered text is never duplicated in children.',
    ],
  },
];

export function ArchitecturePage() {
  const [selectedId, setSelectedId] = useState<string>('lexer');
  const active = ARCH_NODES.find((node) => node.id === selectedId) ?? ARCH_NODES[0];

  return (
    <div className="container">
      <div className="page-header">
        <h1 className="page-title">Architecture</h1>
        <p className="page-subtitle">
          Select any stage in the execution pipeline to inspect its responsibility, inputs, outputs,
          source file, and engineering design decisions.
        </p>
      </div>

      <div className="arch-layout">
        <div className="arch-flow" role="list" aria-label="Shell execution pipeline stages">
          {ARCH_NODES.map((node, index) => (
            <div key={node.id} role="listitem">
              <button
                type="button"
                className={`arch-node-btn${node.id === active.id ? ' active' : ''}`}
                aria-pressed={node.id === active.id}
                onClick={() => setSelectedId(node.id)}
              >
                <div className="row-between">
                  <span style={{ fontWeight: 600, fontSize: '0.96rem' }}>{node.title}</span>
                  <span className="badge" style={{ fontSize: '0.72rem' }}>
                    Stage {index + 1}
                  </span>
                </div>
                <div className="muted" style={{ fontSize: '0.84rem', marginTop: 4 }}>
                  {node.subtitle}
                </div>
              </button>
              {index < ARCH_NODES.length - 1 && (
                <div className="arch-connector" aria-hidden="true" style={{ padding: '4px 0' }}>
                  <ArrowDown size={16} />
                </div>
              )}
            </div>
          ))}
        </div>

        <section
          className="card"
          aria-live="polite"
          style={{ position: 'sticky', top: 'calc(var(--nav-height) + 24px)' }}
        >
          <div className="row-between" style={{ marginBottom: 12 }}>
            <h2 style={{ margin: 0, fontSize: '1.35rem', fontWeight: 600 }}>{active.title}</h2>
            <span className="badge badge-accent">
              <FileCode2 size={13} aria-hidden="true" />
              <span className="mono">{active.file}</span>
            </span>
          </div>

          <p style={{ margin: '0 0 20px', color: 'var(--text-secondary)', fontSize: '0.95rem' }}>
            {active.responsibility}
          </p>

          <div className="grid-2" style={{ marginBottom: 20 }}>
            <div
              style={{
                background: 'var(--bg)',
                border: '1px solid var(--border)',
                borderRadius: 10,
                padding: 14,
              }}
            >
              <div style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                Input
              </div>
              <p style={{ margin: '6px 0 0', fontSize: '0.88rem', color: 'var(--text-primary)' }}>
                {active.input}
              </p>
            </div>
            <div
              style={{
                background: 'var(--bg)',
                border: '1px solid var(--border)',
                borderRadius: 10,
                padding: 14,
              }}
            >
              <div style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                Output
              </div>
              <p style={{ margin: '6px 0 0', fontSize: '0.88rem', color: 'var(--text-primary)' }}>
                {active.output}
              </p>
            </div>
          </div>

          <h3 style={{ margin: '0 0 10px', fontSize: '0.96rem', fontWeight: 600 }}>
            Key Design Decisions
          </h3>
          <ul style={{ margin: 0, paddingLeft: 20, display: 'flex', flexDirection: 'column', gap: 8 }}>
            {active.decisions.map((item) => (
              <li key={item} style={{ fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
                {item}
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
