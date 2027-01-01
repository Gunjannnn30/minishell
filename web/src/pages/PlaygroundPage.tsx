import { useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Copy,
  Eraser,
  Info,
  Keyboard,
  Play,
  RotateCcw,
  Terminal,
} from 'lucide-react';
import { ProcessTreeView } from '../components/ProcessTreeView';
import { TerminalView, type TerminalViewHandle } from '../components/TerminalView';
import { useShellSession } from '../hooks/useShellSession';
import { EXAMPLE_CATEGORIES, EXAMPLE_COMMANDS } from '../simulator/examples';
import type { ExampleCommand } from '../types/shell';

interface PlaygroundPageProps {
  onCopyToast: (msg: string) => void;
}

export function PlaygroundPage({ onCopyToast }: PlaygroundPageProps) {
  const terminalRef = useRef<TerminalViewHandle | null>(null);
  const session = useShellSession();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [showKeyboardHelp, setShowKeyboardHelp] = useState(false);
  const [selectedExample, setSelectedExample] = useState<ExampleCommand | null>(null);

  const handleRunExample = (example: ExampleCommand) => {
    setSelectedExample(example);
    terminalRef.current?.runCommand(example.command);
  };

  const handleInsertExample = (example: ExampleCommand) => {
    setSelectedExample(example);
    terminalRef.current?.insertCommand(example.command);
  };

  const handleCopyOutput = async () => {
    const text = session.transcript
      .map((item) => {
        const body = [item.stdout, item.stderr].filter(Boolean).join('');
        return `${item.prompt}${item.command}\n${body}`.trimEnd();
      })
      .join('\n\n');
    if (!text) {
      onCopyToast('No output to copy yet');
      return;
    }
    try {
      await navigator.clipboard.writeText(text);
      onCopyToast('Copied session output to clipboard');
    } catch {
      onCopyToast('Could not access clipboard');
    }
  };

  return (
    <div className="container">
      <div className="page-header">
        <div className="row-between">
          <div>
            <h1 className="page-title">Interactive Playground</h1>
            <p className="page-subtitle">
              Test parsing, pipelines, redirection, variables, and simulated jobs directly in your
              browser using xterm.js and an in-memory virtual filesystem.
            </p>
          </div>
          <span className="badge badge-warning" title="Commands execute locally in TypeScript, never on a remote server.">
            <Info size={13} aria-hidden="true" />
            <span>Browser Simulation — Local Only</span>
          </span>
        </div>
      </div>

      <div className="playground-layout">
        <aside className="playground-sidebar" aria-label="Command library">
          <button
            type="button"
            className="btn btn-secondary btn-sm sidebar-toggle-mobile"
            aria-expanded={sidebarOpen}
            onClick={() => setSidebarOpen((prev) => !prev)}
          >
            <span>Command Library</span>
            {sidebarOpen ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
          </button>

          <div className={`sidebar-list${sidebarOpen ? '' : ' collapsed'}`}>
            <div className="row-between" style={{ marginBottom: 14 }}>
              <span style={{ fontWeight: 600, fontSize: '0.9rem' }}>Command Library</span>
              <span className="badge" style={{ fontSize: '0.7rem' }}>
                {EXAMPLE_COMMANDS.length}
              </span>
            </div>

            {EXAMPLE_CATEGORIES.map((category) => (
              <div key={category} className="example-group">
                <h2 className="example-group-title">{category}</h2>
                {EXAMPLE_COMMANDS.filter((item) => item.category === category).map((item) => (
                  <div
                    key={item.id}
                    className={`example-btn${selectedExample?.id === item.id ? ' active' : ''}`}
                    style={{ display: 'flex', flexDirection: 'column', gap: 6 }}
                  >
                    <button
                      type="button"
                      onClick={() => handleRunExample(item)}
                      style={{
                        background: 'transparent',
                        border: 'none',
                        padding: 0,
                        textAlign: 'left',
                        width: '100%',
                      }}
                    >
                      <span className="example-btn-label">{item.label}</span>
                      <span className="example-btn-cmd">{item.command}</span>
                    </button>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        style={{ padding: '2px 6px', fontSize: '0.72rem' }}
                        onClick={() => handleRunExample(item)}
                      >
                        <Play size={11} aria-hidden="true" />
                        <span>Run</span>
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        style={{ padding: '2px 6px', fontSize: '0.72rem' }}
                        onClick={() => handleInsertExample(item)}
                      >
                        <span>Insert</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ))}
          </div>
        </aside>

        <section className="playground-main" aria-label="Terminal workspace">
          <div className="terminal-window">
            <div className="terminal-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <div className="terminal-dots" aria-hidden="true">
                  <span className="terminal-dot" />
                  <span className="terminal-dot" />
                  <span className="terminal-dot" />
                </div>
                <span className="terminal-title">
                  <Terminal size={13} aria-hidden="true" />
                  <span>minishell (browser-sim)</span>
                </span>
                <span
                  className={`badge ${session.exitStatus === 0 ? 'badge-success' : 'badge-error'}`}
                  aria-label={`Last exit status ${session.exitStatus}`}
                >
                  exit {session.exitStatus}
                </span>
              </div>

              <div className="terminal-actions">
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => setShowKeyboardHelp((prev) => !prev)}
                  aria-expanded={showKeyboardHelp}
                >
                  <Keyboard size={14} aria-hidden="true" />
                  <span>Keys</span>
                </button>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={handleCopyOutput}
                >
                  <Copy size={14} aria-hidden="true" />
                  <span>Copy output</span>
                </button>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => terminalRef.current?.clear()}
                >
                  <Eraser size={14} aria-hidden="true" />
                  <span>Clear</span>
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => {
                    setSelectedExample(null);
                    terminalRef.current?.reset();
                  }}
                >
                  <RotateCcw size={14} aria-hidden="true" />
                  <span>Reset session</span>
                </button>
              </div>
            </div>

            {showKeyboardHelp && (
              <div
                style={{
                  padding: '12px 14px',
                  background: 'var(--surface)',
                  borderBottom: '1px solid var(--border)',
                }}
              >
                <div style={{ fontSize: '0.8rem', fontWeight: 600 }}>Keyboard shortcuts</div>
                <div className="kbd-list">
                  <div className="kbd-item">
                    <span>Run command</span>
                    <kbd>Enter</kbd>
                  </div>
                  <div className="kbd-item">
                    <span>Previous / next history</span>
                    <span>
                      <kbd>↑</kbd> <kbd>↓</kbd>
                    </span>
                  </div>
                  <div className="kbd-item">
                    <span>Cancel current line</span>
                    <kbd>Ctrl+C</kbd>
                  </div>
                  <div className="kbd-item">
                    <span>Clear screen</span>
                    <kbd>Ctrl+L</kbd>
                  </div>
                </div>
              </div>
            )}

            <TerminalView
              ref={terminalRef}
              onExecute={session.execute}
              onReset={session.resetSession}
              getPrompt={session.getPrompt}
              getHistory={session.getHistory}
            />
          </div>

          <div className="inspector-grid">
            <section className="card" aria-labelledby="explanation-heading">
              <div className="row-between" style={{ marginBottom: 10 }}>
                <h2 id="explanation-heading" style={{ margin: 0, fontSize: '1rem', fontWeight: 600 }}>
                  Command Explanation
                </h2>
                <span className="badge" style={{ fontSize: '0.72rem' }}>
                  Simulator vs Native
                </span>
              </div>

              {session.lastCommand ? (
                <div className="stack-3">
                  <code
                    style={{
                      display: 'block',
                      padding: '8px 10px',
                      borderRadius: 8,
                      background: 'var(--bg)',
                      border: '1px solid var(--border)',
                      fontSize: '0.82rem',
                      color: 'var(--accent)',
                    }}
                  >
                    {session.lastCommand}
                  </code>
                  <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
                    {session.lastResult?.explanation}
                  </p>
                  {selectedExample && selectedExample.command === session.lastCommand && (
                    <p
                      style={{
                        margin: 0,
                        paddingTop: 8,
                        borderTop: '1px solid var(--border-subtle)',
                        fontSize: '0.82rem',
                        color: 'var(--text-muted)',
                      }}
                    >
                      <strong style={{ color: 'var(--text-primary)' }}>Native C++ behavior: </strong>
                      {selectedExample.nativeNote}
                    </p>
                  )}
                </div>
              ) : (
                <p className="muted" style={{ margin: 0, fontSize: '0.88rem' }}>
                  Execute a command or pick an example on the left to see how the lexer, parser, and
                  native POSIX executor handle it.
                </p>
              )}
            </section>

            <section className="card" aria-labelledby="tree-heading">
              <div className="row-between" style={{ marginBottom: 10 }}>
                <h2 id="tree-heading" style={{ margin: 0, fontSize: '1rem', fontWeight: 600 }}>
                  Educational Process Tree
                </h2>
                <span className="badge badge-accent" style={{ fontSize: '0.72rem' }}>
                  POSIX model
                </span>
              </div>
              <ProcessTreeView node={session.processTree} />
            </section>
          </div>
        </section>
      </div>
    </div>
  );
}
