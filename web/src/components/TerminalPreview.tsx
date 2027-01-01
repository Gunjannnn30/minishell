import { useRef, useState } from 'react';
import { MiniShellSimulator } from '../simulator/shell';

interface PreviewEntry {
  prompt: string;
  command: string;
  output: string;
  isError?: boolean;
}

function createSeededPreview(): { sim: MiniShellSimulator; entries: PreviewEntry[] } {
  const sim = new MiniShellSimulator();
  const initialCommands = [
    'pwd',
    'echo "Hello MiniShell"',
    'cat notes.txt | sort | uniq',
  ];
  const entries: PreviewEntry[] = initialCommands.map((command) => {
    const prompt = sim.getPrompt();
    const res = sim.execute(command);
    return {
      prompt,
      command,
      output: (res.stdout + res.stderr).trimEnd(),
      isError: res.exitStatus !== 0,
    };
  });
  return { sim, entries };
}

export function TerminalPreview() {
  const seededRef = useRef<{ sim: MiniShellSimulator; entries: PreviewEntry[] } | null>(null);
  if (!seededRef.current) {
    seededRef.current = createSeededPreview();
  }
  const [entries, setEntries] = useState<PreviewEntry[]>(seededRef.current.entries);
  const [input, setInput] = useState('');
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cmd = input.trim();
    if (!cmd) return;
    const sim = seededRef.current!.sim;
    const prompt = sim.getPrompt();
    const res = sim.execute(cmd);
    if (res.clearRequested) {
      setEntries([]);
    } else {
      setEntries((prev) => [
        ...prev,
        {
          prompt,
          command: cmd,
          output: (res.stdout + res.stderr).trimEnd(),
          isError: res.exitStatus !== 0,
        },
      ]);
    }
    setInput('');
    window.requestAnimationFrame(() => {
      if (scrollRef.current) {
        scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
      }
    });
  };

  return (
    <div className="terminal-window" aria-label="Interactive terminal preview">
      <div className="terminal-header">
        <div className="terminal-dots" aria-hidden="true">
          <span className="terminal-dot" />
          <span className="terminal-dot" />
          <span className="terminal-dot" />
        </div>
        <span className="terminal-title">minishell — preview</span>
        <span className="badge badge-warning">Simulation</span>
      </div>

      <div className="terminal-preview-body" ref={scrollRef}>
        {entries.map((entry, idx) => (
          <div key={idx} style={{ marginBottom: 10 }}>
            <div>
              <span className="text-accent">{entry.prompt}</span>
              <span>{entry.command}</span>
            </div>
            {entry.output && (
              <pre
                style={{
                  margin: '2px 0 0',
                  whiteSpace: 'pre-wrap',
                  wordBreak: 'break-word',
                  color: entry.isError ? 'var(--error)' : 'var(--text-secondary)',
                }}
              >
                {entry.output}
              </pre>
            )}
          </div>
        ))}
      </div>

      <form className="terminal-preview-input" onSubmit={handleSubmit}>
        <label htmlFor="preview-cmd" className="sr-only">
          Try a simulated MiniShell command
        </label>
        <span className="mono text-accent" style={{ fontSize: '0.85rem' }} aria-hidden="true">
          $
        </span>
        <input
          id="preview-cmd"
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Try: ls | sort  or  export NAME=Gunjan"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
        />
      </form>
    </div>
  );
}
