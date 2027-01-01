import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { Terminal as XTerm } from '@xterm/xterm';
import { FitAddon } from '@xterm/addon-fit';
import '@xterm/xterm/css/xterm.css';
import { CornerDownLeft } from 'lucide-react';
import type { ExecutionResult } from '../types/shell';

export interface TerminalViewHandle {
  runCommand: (command: string) => void;
  insertCommand: (command: string) => void;
  clear: () => void;
  reset: () => void;
  focus: () => void;
}

interface TerminalViewProps {
  onExecute: (command: string) => ExecutionResult;
  onReset: () => void;
  getPrompt: () => string;
  getHistory: () => string[];
}

function toCrlf(text: string): string {
  return text.replace(/\r?\n/g, '\r\n');
}

const WELCOME_BANNER =
  '\x1b[36mMiniShell Browser Playground\x1b[0m \x1b[90m(deterministic in-memory simulation)\x1b[0m\r\n' +
  '\x1b[90mType \x1b[37mhelp\x1b[90m to list commands, or pick an exercise from the Command Library.\x1b[0m\r\n\r\n';

export const TerminalView = forwardRef<TerminalViewHandle, TerminalViewProps>(
  function TerminalView({ onExecute, onReset, getPrompt, getHistory }, ref) {
    const hostRef = useRef<HTMLDivElement | null>(null);
    const termRef = useRef<XTerm | null>(null);
    const fitRef = useRef<FitAddon | null>(null);
    const lineBufferRef = useRef('');
    const histIndexRef = useRef(0);
    const callbacksRef = useRef({ onExecute, onReset, getPrompt, getHistory });
    const [entryValue, setEntryValue] = useState('');

    callbacksRef.current = { onExecute, onReset, getPrompt, getHistory };

    const writePrompt = useCallback((term: XTerm) => {
      const prompt = callbacksRef.current.getPrompt();
      term.write(`\x1b[36m${prompt}\x1b[0m`);
    }, []);

    const executeAndRender = useCallback((term: XTerm, command: string, echoCommand: boolean) => {
      if (echoCommand) {
        term.write(command);
      }
      term.write('\r\n');
      const result = callbacksRef.current.onExecute(command);
      if (result.clearRequested) {
        term.clear();
      } else {
        if (result.stdout) {
          term.write(toCrlf(result.stdout));
        }
        if (result.stderr) {
          term.write(`\x1b[31m${toCrlf(result.stderr)}\x1b[0m`);
        }
      }
      lineBufferRef.current = '';
      histIndexRef.current = callbacksRef.current.getHistory().length;
      writePrompt(term);
    }, [writePrompt]);

    useImperativeHandle(ref, () => ({
      runCommand(command: string) {
        const term = termRef.current;
        if (!term) return;
        // Clear current partial input on the line first
        if (lineBufferRef.current.length > 0) {
          term.write('\b \b'.repeat(lineBufferRef.current.length));
          lineBufferRef.current = '';
        }
        executeAndRender(term, command, true);
        term.focus();
      },
      insertCommand(command: string) {
        const term = termRef.current;
        setEntryValue(command);
        if (!term) return;
        if (lineBufferRef.current.length > 0) {
          term.write('\b \b'.repeat(lineBufferRef.current.length));
        }
        lineBufferRef.current = command;
        term.write(command);
        term.focus();
      },
      clear() {
        const term = termRef.current;
        if (!term) return;
        term.clear();
        lineBufferRef.current = '';
        writePrompt(term);
        term.focus();
      },
      reset() {
        const term = termRef.current;
        callbacksRef.current.onReset();
        setEntryValue('');
        lineBufferRef.current = '';
        histIndexRef.current = 0;
        if (!term) return;
        term.reset();
        term.write(WELCOME_BANNER);
        writePrompt(term);
        term.focus();
      },
      focus() {
        termRef.current?.focus();
      },
    }));

    useEffect(() => {
      const host = hostRef.current;
      if (!host) return;

      const term = new XTerm({
        fontFamily: "'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace",
        fontSize: 14,
        lineHeight: 1.45,
        cursorBlink: true,
        convertEol: false,
        theme: {
          background: '#080C13',
          foreground: '#E5E7EB',
          cursor: '#38BDF8',
          selectionBackground: 'rgba(56, 189, 248, 0.28)',
          black: '#0B0F17',
          red: '#FB7185',
          green: '#34D399',
          yellow: '#FBBF24',
          blue: '#38BDF8',
          cyan: '#38BDF8',
          white: '#E5E7EB',
          brightBlack: '#64748B',
        },
      });

      const fitAddon = new FitAddon();
      term.loadAddon(fitAddon);
      term.open(host);
      try {
        fitAddon.fit();
      } catch {
        // Container may still be settling during initial mount.
      }

      termRef.current = term;
      fitRef.current = fitAddon;

      term.write(WELCOME_BANNER);
      writePrompt(term);

      const disposable = term.onData((data) => {
        if (data === '\r') {
          executeAndRender(term, lineBufferRef.current, false);
          return;
        }
        if (data === '\u0003') {
          // Ctrl+C
          term.write('^C\r\n');
          lineBufferRef.current = '';
          writePrompt(term);
          return;
        }
        if (data === '\u000c') {
          // Ctrl+L
          term.clear();
          lineBufferRef.current = '';
          writePrompt(term);
          return;
        }
        if (data === '\u007f') {
          // Backspace
          if (lineBufferRef.current.length > 0) {
            lineBufferRef.current = lineBufferRef.current.slice(0, -1);
            term.write('\b \b');
          }
          return;
        }
        if (data === '\x1b[A') {
          // Up arrow
          const hist = callbacksRef.current.getHistory();
          if (hist.length === 0) return;
          if (histIndexRef.current > 0) {
            histIndexRef.current -= 1;
          }
          if (lineBufferRef.current.length > 0) {
            term.write('\b \b'.repeat(lineBufferRef.current.length));
          }
          const entry = hist[histIndexRef.current] ?? '';
          lineBufferRef.current = entry;
          term.write(entry);
          return;
        }
        if (data === '\x1b[B') {
          // Down arrow
          const hist = callbacksRef.current.getHistory();
          if (histIndexRef.current < hist.length) {
            histIndexRef.current += 1;
          }
          if (lineBufferRef.current.length > 0) {
            term.write('\b \b'.repeat(lineBufferRef.current.length));
          }
          const entry = histIndexRef.current < hist.length ? hist[histIndexRef.current] : '';
          lineBufferRef.current = entry;
          term.write(entry);
          return;
        }
        // Filter out unhandled escape sequences while allowing printable text & paste.
        if (data.startsWith('\x1b')) {
          return;
        }
        const printable = data.replace(/\r?\n/g, '');
        if (printable) {
          lineBufferRef.current += printable;
          term.write(printable);
        }
      });

      const observer = new ResizeObserver(() => {
        try {
          fitAddon.fit();
        } catch {
          // Ignore resize errors when hidden.
        }
      });
      observer.observe(host);

      return () => {
        observer.disconnect();
        disposable.dispose();
        term.dispose();
        termRef.current = null;
        fitRef.current = null;
      };
    }, [executeAndRender, writePrompt]);

    const handleSubmitBar = (e: React.FormEvent) => {
      e.preventDefault();
      const term = termRef.current;
      const cmd = entryValue;
      setEntryValue('');
      if (!term) return;
      if (lineBufferRef.current.length > 0) {
        term.write('\b \b'.repeat(lineBufferRef.current.length));
        lineBufferRef.current = '';
      }
      executeAndRender(term, cmd, true);
    };

    return (
      <>
        <div className="terminal-body">
          <div
            ref={hostRef}
            className="xterm-host"
            aria-label="Interactive MiniShell browser terminal"
          />
        </div>
        <form className="mobile-cmd-bar" onSubmit={handleSubmitBar} aria-label="Command input bar">
          <label htmlFor="playground-command-input" className="sr-only">
            Enter a simulated shell command
          </label>
          <span className="mono text-accent" aria-hidden="true" style={{ fontSize: '0.85rem' }}>
            &gt;
          </span>
          <input
            id="playground-command-input"
            type="text"
            value={entryValue}
            onChange={(e) => setEntryValue(e.target.value)}
            placeholder="Type a command (e.g. cat notes.txt | sort | uniq)"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
          />
          <button type="submit" className="btn btn-secondary btn-sm">
            <CornerDownLeft size={14} aria-hidden="true" />
            <span>Run</span>
          </button>
        </form>
      </>
    );
  },
);
