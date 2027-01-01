import type {
  ExecutionResult,
  ExpandedCommand,
  SimpleCommand,
  SimulatedJob,
  WordPart,
} from '../types/shell';
import { tokenize } from './lexer';
import { parse } from './parser';
import { buildProcessTree, describeExecution, nextSimulatedPid } from './processTree';
import { VirtualFileSystem } from './vfs';

const SIMULATED_HOME = '/home/gunjan';
const INITIAL_CWD = '/home/gunjan/projects/minishell';

export const SUPPORTED_COMMANDS = [
  'pwd',
  'cd',
  'ls',
  'cat',
  'echo',
  'printf',
  'sort',
  'uniq',
  'wc',
  'grep',
  'head',
  'tail',
  'mkdir',
  'touch',
  'rm',
  'export',
  'unset',
  'env',
  'history',
  'clear',
  'jobs',
  'fg',
  'bg',
  'sleep',
  'whoami',
  'date',
  'help',
  'exit',
] as const;

function isNameStart(ch: string): boolean {
  return /[A-Za-z_]/.test(ch);
}

function isNameChar(ch: string): boolean {
  return /[A-Za-z0-9_]/.test(ch);
}

export function isValidVarName(name: string): boolean {
  return /^[A-Za-z_][A-Za-z0-9_]*$/.test(name);
}

interface StageIO {
  stdout: string;
  stderr: string;
  exitStatus: number;
  clearRequested?: boolean;
}

export class MiniShellSimulator {
  private vfs = new VirtualFileSystem();
  private env = new Map<string, string>();
  private history: string[] = [];
  private jobs: SimulatedJob[] = [];
  private nextJobId = 1;
  private cwd = INITIAL_CWD;
  private lastStatus = 0;

  constructor() {
    this.resetEnv();
  }

  private resetEnv(): void {
    this.env.clear();
    this.env.set('HOME', SIMULATED_HOME);
    this.env.set('USER', 'gunjan');
    this.env.set('PWD', INITIAL_CWD);
    this.env.set('SHELL', '/usr/local/bin/minishell');
    this.env.set('TERM', 'xterm-256color');
    this.env.set('PATH', '/usr/local/bin:/usr/bin:/bin');
    this.env.set('HISTSIZE', '500');
  }

  reset(): void {
    this.vfs.reset();
    this.resetEnv();
    this.history = [];
    this.jobs = [];
    this.nextJobId = 1;
    this.cwd = INITIAL_CWD;
    this.lastStatus = 0;
  }

  getCwd(): string {
    return this.cwd;
  }

  getLastStatus(): number {
    return this.lastStatus;
  }

  getHistory(): string[] {
    return [...this.history];
  }

  setEnv(name: string, value: string): void {
    if (isValidVarName(name)) {
      this.env.set(name, value);
    }
  }

  getEnv(name: string): string | undefined {
    return this.env.get(name);
  }

  setLastStatus(status: number): void {
    this.lastStatus = status;
  }

  getPrompt(): string {
    const shortCwd = this.cwd.startsWith(SIMULATED_HOME)
      ? '~' + this.cwd.slice(SIMULATED_HOME.length)
      : this.cwd;
    return `minishell:${shortCwd}$ `;
  }

  expandText(text: string, lastStatus: number): string {
    let out = '';
    let i = 0;
    const n = text.length;

    while (i < n) {
      if (text[i] !== '$') {
        out += text[i];
        i += 1;
        continue;
      }
      if (i + 1 >= n) {
        out += '$';
        break;
      }

      const next = text[i + 1];
      if (next === '?') {
        out += String(lastStatus);
        i += 2;
      } else if (next === '$') {
        out += '1042';
        i += 2;
      } else if (next === '{') {
        const close = text.indexOf('}', i + 2);
        if (close === -1) {
          out += '$';
          i += 1;
          continue;
        }
        const name = text.slice(i + 2, close);
        if (name === '?') {
          out += String(lastStatus);
        } else if (name === '$') {
          out += '1042';
        } else if (isValidVarName(name)) {
          out += this.env.get(name) ?? '';
        } else {
          out += text.slice(i, close + 1);
        }
        i = close + 1;
      } else if (isNameStart(next)) {
        let end = i + 2;
        while (end < n && isNameChar(text[end])) {
          end += 1;
        }
        const name = text.slice(i + 1, end);
        out += this.env.get(name) ?? '';
        i = end;
      } else {
        out += '$';
        i += 1;
      }
    }

    return out;
  }

  expandWord(parts: WordPart[], lastStatus = this.lastStatus): string {
    return parts
      .map((part) => (part.expandable ? this.expandText(part.text, lastStatus) : part.text))
      .join('');
  }

  private expandCommand(cmd: SimpleCommand): ExpandedCommand {
    return {
      args: cmd.argParts.map((parts) => this.expandWord(parts, this.lastStatus)),
      redirections: cmd.redirections.map((r) => ({
        kind: r.kind,
        target: this.expandWord(r.targetParts, this.lastStatus),
      })),
    };
  }

  execute(line: string, recordHistory = true): ExecutionResult {
    const trimmed = line.trim();
    if (!trimmed) {
      return {
        stdout: '',
        stderr: '',
        exitStatus: this.lastStatus,
        processTree: null,
        explanation: 'Empty input — prompt returned immediately without spawning processes.',
      };
    }

    if (recordHistory) {
      const upper = trimmed.toUpperCase();
      const sensitive =
        line.startsWith(' ') ||
        upper.includes('PASSWORD=') ||
        upper.includes('SECRET=') ||
        upper.includes('API_KEY=') ||
        upper.includes('TOKEN=');
      if (!sensitive && this.history[this.history.length - 1] !== trimmed) {
        this.history.push(trimmed);
        if (this.history.length > 500) {
          this.history.shift();
        }
      }
    }

    const lex = tokenize(line);
    if (!lex.ok) {
      this.lastStatus = 2;
      return {
        stdout: '',
        stderr: `minishell: syntax error: ${lex.error}\n`,
        exitStatus: 2,
        processTree: null,
        explanation: `Lexer stopped at character ${(lex.errorPosition ?? 0) + 1}: ${lex.error}.`,
      };
    }

    if (lex.tokens.length === 0) {
      return {
        stdout: '',
        stderr: '',
        exitStatus: this.lastStatus,
        processTree: null,
        explanation: 'Comment or whitespace ignored by the lexer.',
      };
    }

    const parsed = parse(lex.tokens);
    if (!parsed.ok) {
      this.lastStatus = 2;
      return {
        stdout: '',
        stderr: `minishell: ${parsed.error}\n`,
        exitStatus: 2,
        processTree: null,
        explanation: `Parser rejected invalid syntax: ${parsed.error}.`,
      };
    }

    let stdout = '';
    let stderr = '';
    let clearRequested = false;
    let lastTree = null;
    let lastExplanation = '';

    for (const pipeline of parsed.commandList.pipelines) {
      const expanded = pipeline.commands.map((cmd) => this.expandCommand(cmd));
      lastTree = buildProcessTree(expanded, pipeline.background);
      lastExplanation = describeExecution(expanded, pipeline.background);

      if (pipeline.background) {
        const pid = nextSimulatedPid();
        const id = this.nextJobId++;
        this.jobs.push({ id, pid, command: trimmed, state: 'Running' });
        stdout += `[${id}] ${pid}\n`;
        this.lastStatus = 0;
        continue;
      }

      let pipeInput = '';
      let stageStatus = 0;

      for (let idx = 0; idx < expanded.length; idx += 1) {
        const cmd = expanded[idx];
        let stdinText = pipeInput;
        let redirErr = '';

        // Input redirections (<) apply before command runs.
        for (const redir of cmd.redirections) {
          if (redir.kind === 'in') {
            const abs = this.vfs.resolvePath(this.cwd, redir.target, this.env.get('HOME') ?? SIMULATED_HOME);
            const read = this.vfs.readFile(abs);
            if (!read.ok) {
              redirErr = `minishell: ${redir.target}: ${read.error}\n`;
              break;
            }
            stdinText = read.content;
          }
        }

        if (redirErr) {
          stderr += redirErr;
          stageStatus = 1;
          pipeInput = '';
          continue;
        }

        const inSubshell = expanded.length > 1;
        const io = this.runSingleCommand(cmd.args, stdinText, inSubshell);
        if (io.clearRequested) clearRequested = true;
        stageStatus = io.exitStatus;

        let cmdStdout = io.stdout;
        let cmdStderr = io.stderr;
        let redirectedOut = false;
        let redirectedErr = false;

        for (const redir of cmd.redirections) {
          if (redir.kind === 'out_trunc' || redir.kind === 'out_append') {
            const abs = this.vfs.resolvePath(this.cwd, redir.target, this.env.get('HOME') ?? SIMULATED_HOME);
            const wr = this.vfs.writeFile(abs, cmdStdout, redir.kind === 'out_append');
            if (!wr.ok) {
              cmdStderr += `minishell: ${redir.target}: ${wr.error}\n`;
              stageStatus = 1;
            } else {
              redirectedOut = true;
              cmdStdout = '';
            }
          } else if (redir.kind === 'err_trunc' || redir.kind === 'err_append') {
            const abs = this.vfs.resolvePath(this.cwd, redir.target, this.env.get('HOME') ?? SIMULATED_HOME);
            const wr = this.vfs.writeFile(abs, cmdStderr, redir.kind === 'err_append');
            if (!wr.ok) {
              cmdStderr += `minishell: ${redir.target}: ${wr.error}\n`;
              stageStatus = 1;
            } else {
              redirectedErr = true;
              cmdStderr = '';
            }
          }
        }

        if (!redirectedErr) {
          stderr += cmdStderr;
        }

        if (idx < expanded.length - 1) {
          pipeInput = redirectedOut ? '' : cmdStdout;
        } else if (!redirectedOut) {
          stdout += cmdStdout;
        }
      }

      this.lastStatus = stageStatus;
    }

    return {
      stdout,
      stderr,
      exitStatus: this.lastStatus,
      clearRequested,
      processTree: lastTree,
      explanation: lastExplanation,
    };
  }

  private runSingleCommand(args: string[], stdinText: string, inSubshell: boolean): StageIO {
    if (args.length === 0) {
      return { stdout: '', stderr: '', exitStatus: 0 };
    }

    const cmd = args[0];
    const rest = args.slice(1);
    const home = this.env.get('HOME') ?? SIMULATED_HOME;

    switch (cmd) {
      case 'pwd':
        return { stdout: `${this.cwd}\n`, stderr: '', exitStatus: 0 };

      case 'cd': {
        if (rest.length > 1) {
          return { stdout: '', stderr: 'cd: too many arguments\n', exitStatus: 1 };
        }
        let target = rest[0] ?? home;
        let printTarget = false;
        if (target === '-') {
          const oldpwd = this.env.get('OLDPWD');
          if (!oldpwd) return { stdout: '', stderr: 'cd: OLDPWD not set\n', exitStatus: 1 };
          target = oldpwd;
          printTarget = true;
        }
        const abs = this.vfs.resolvePath(this.cwd, target, home);
        const node = this.vfs.getNode(abs);
        if (!node) return { stdout: '', stderr: `cd: ${target}: No such file or directory\n`, exitStatus: 1 };
        if (node.kind !== 'dir') return { stdout: '', stderr: `cd: ${target}: Not a directory\n`, exitStatus: 1 };
        if (!inSubshell) {
          this.env.set('OLDPWD', this.cwd);
          this.cwd = abs;
          this.env.set('PWD', abs);
        }
        return { stdout: printTarget ? `${abs}\n` : '', stderr: '', exitStatus: 0 };
      }

      case 'echo': {
        let newline = true;
        let start = 0;
        if (rest[0] === '-n') {
          newline = false;
          start = 1;
        }
        const text = rest.slice(start).join(' ');
        return { stdout: newline ? `${text}\n` : text, stderr: '', exitStatus: 0 };
      }

      case 'printf': {
        if (rest.length === 0) return { stdout: '', stderr: '', exitStatus: 0 };
        const unescaped = rest[0]
          .replace(/\\n/g, '\n')
          .replace(/\\t/g, '\t')
          .replace(/\\\\/g, '\\');
        return { stdout: unescaped, stderr: '', exitStatus: 0 };
      }

      case 'ls': {
        const flags = new Set<string>();
        const targets: string[] = [];
        for (const arg of rest) {
          if (arg.startsWith('-') && arg.length > 1) {
            for (const ch of arg.slice(1)) flags.add(ch);
          } else {
            targets.push(arg);
          }
        }
        const paths = targets.length > 0 ? targets : [this.cwd];
        let out = '';
        let err = '';
        let status = 0;

        for (const p of paths) {
          const abs = this.vfs.resolvePath(this.cwd, p, home);
          const listed = this.vfs.listDir(abs);
          if (!listed.ok) {
            err += `ls: ${p}: ${listed.error}\n`;
            status = 2;
            continue;
          }
          if (paths.length > 1) out += `${p}:\n`;
          const entries = flags.has('a')
            ? [{ name: '.', kind: 'dir' as const }, { name: '..', kind: 'dir' as const }, ...listed.entries]
            : listed.entries;

          if (flags.has('l')) {
            for (const entry of entries) {
              const mode = entry.kind === 'dir' ? 'drwxr-xr-x' : '-rw-r--r--';
              out += `${mode}  1 gunjan gunjan  ${entry.kind === 'dir' ? '4096' : ' 128'}  ${entry.name}\n`;
            }
          } else {
            out += entries.map((e) => (e.kind === 'dir' ? `${e.name}/` : e.name)).join('\n') + (entries.length ? '\n' : '');
          }
        }
        return { stdout: out, stderr: err, exitStatus: status };
      }

      case 'cat': {
        if (rest.length === 0) {
          return { stdout: stdinText, stderr: '', exitStatus: 0 };
        }
        let out = '';
        let err = '';
        let status = 0;
        for (const file of rest) {
          const abs = this.vfs.resolvePath(this.cwd, file, home);
          const res = this.vfs.readFile(abs);
          if (!res.ok) {
            err += `cat: ${file}: ${res.error}\n`;
            status = 1;
          } else {
            out += res.content;
          }
        }
        return { stdout: out, stderr: err, exitStatus: status };
      }

      case 'sort': {
        const content = rest.length > 0 ? this.readConcatFiles(rest, home) : { text: stdinText, err: '', status: 0 };
        if (content.err) return { stdout: '', stderr: content.err, exitStatus: content.status };
        const lines = content.text.split('\n');
        const hadTrailing = content.text.endsWith('\n');
        if (hadTrailing) lines.pop();
        lines.sort((a, b) => a.localeCompare(b));
        return {
          stdout: lines.length ? lines.join('\n') + '\n' : '',
          stderr: '',
          exitStatus: 0,
        };
      }

      case 'uniq': {
        const content = rest.length > 0 ? this.readConcatFiles(rest, home) : { text: stdinText, err: '', status: 0 };
        if (content.err) return { stdout: '', stderr: content.err, exitStatus: content.status };
        const lines = content.text.split('\n');
        if (content.text.endsWith('\n')) lines.pop();
        const deduped: string[] = [];
        for (const line of lines) {
          if (deduped[deduped.length - 1] !== line) {
            deduped.push(line);
          }
        }
        return {
          stdout: deduped.length ? deduped.join('\n') + '\n' : '',
          stderr: '',
          exitStatus: 0,
        };
      }

      case 'wc': {
        const flags = new Set<string>();
        const files: string[] = [];
        for (const a of rest) {
          if (a.startsWith('-') && a.length > 1) {
            for (const ch of a.slice(1)) flags.add(ch);
          } else {
            files.push(a);
          }
        }
        const content = files.length > 0 ? this.readConcatFiles(files, home) : { text: stdinText, err: '', status: 0 };
        if (content.err) return { stdout: '', stderr: content.err, exitStatus: content.status };
        const lineCount = (content.text.match(/\n/g) ?? []).length;
        const wordCount = content.text.trim() ? content.text.trim().split(/\s+/).length : 0;
        const byteCount = new TextEncoder().encode(content.text).length;

        if (flags.has('l')) return { stdout: `${lineCount}\n`, stderr: '', exitStatus: 0 };
        if (flags.has('w')) return { stdout: `${wordCount}\n`, stderr: '', exitStatus: 0 };
        if (flags.has('c')) return { stdout: `${byteCount}\n`, stderr: '', exitStatus: 0 };
        return { stdout: `${lineCount} ${wordCount} ${byteCount}\n`, stderr: '', exitStatus: 0 };
      }

      case 'grep': {
        if (rest.length === 0) {
          return { stdout: '', stderr: 'grep: missing search pattern\n', exitStatus: 2 };
        }
        const caseInsensitive = rest[0] === '-i';
        const pattern = caseInsensitive ? rest[1] : rest[0];
        const files = caseInsensitive ? rest.slice(2) : rest.slice(1);
        if (!pattern) {
          return { stdout: '', stderr: 'grep: missing search pattern\n', exitStatus: 2 };
        }
        const source = files.length > 0 ? this.readConcatFiles(files, home) : { text: stdinText, err: '', status: 0 };
        if (source.err) return { stdout: '', stderr: source.err, exitStatus: 2 };
        const needle = caseInsensitive ? pattern.toLowerCase() : pattern;
        const lines = source.text.split('\n');
        if (source.text.endsWith('\n')) lines.pop();
        const matches = lines.filter((line) => (caseInsensitive ? line.toLowerCase() : line).includes(needle));
        return {
          stdout: matches.length ? matches.join('\n') + '\n' : '',
          stderr: '',
          exitStatus: matches.length > 0 ? 0 : 1,
        };
      }

      case 'head':
      case 'tail': {
        let count = 10;
        const files: string[] = [];
        for (let i = 0; i < rest.length; i += 1) {
          if (rest[i] === '-n' && i + 1 < rest.length) {
            const parsed = Number.parseInt(rest[i + 1], 10);
            if (!Number.isNaN(parsed) && parsed >= 0) count = parsed;
            i += 1;
          } else {
            files.push(rest[i]);
          }
        }
        const source = files.length > 0 ? this.readConcatFiles(files, home) : { text: stdinText, err: '', status: 0 };
        if (source.err) return { stdout: '', stderr: source.err, exitStatus: 1 };
        const lines = source.text.split('\n');
        if (source.text.endsWith('\n')) lines.pop();
        const slice = cmd === 'head' ? lines.slice(0, count) : lines.slice(-count);
        return {
          stdout: slice.length ? slice.join('\n') + '\n' : '',
          stderr: '',
          exitStatus: 0,
        };
      }

      case 'mkdir': {
        if (rest.length === 0) return { stdout: '', stderr: 'mkdir: missing operand\n', exitStatus: 1 };
        for (const p of rest) {
          const abs = this.vfs.resolvePath(this.cwd, p, home);
          const res = this.vfs.mkdir(abs);
          if (!res.ok) return { stdout: '', stderr: `mkdir: ${p}: ${res.error}\n`, exitStatus: 1 };
        }
        return { stdout: '', stderr: '', exitStatus: 0 };
      }

      case 'touch': {
        if (rest.length === 0) return { stdout: '', stderr: 'touch: missing file operand\n', exitStatus: 1 };
        for (const p of rest) {
          const abs = this.vfs.resolvePath(this.cwd, p, home);
          const res = this.vfs.touch(abs);
          if (!res.ok) return { stdout: '', stderr: `touch: ${p}: ${res.error}\n`, exitStatus: 1 };
        }
        return { stdout: '', stderr: '', exitStatus: 0 };
      }

      case 'rm': {
        const recursive = rest.includes('-r') || rest.includes('-rf');
        const targets = rest.filter((a) => !a.startsWith('-'));
        if (targets.length === 0) return { stdout: '', stderr: 'rm: missing operand\n', exitStatus: 1 };
        for (const p of targets) {
          const abs = this.vfs.resolvePath(this.cwd, p, home);
          const res = this.vfs.remove(abs, recursive);
          if (!res.ok) return { stdout: '', stderr: `rm: ${p}: ${res.error}\n`, exitStatus: 1 };
        }
        return { stdout: '', stderr: '', exitStatus: 0 };
      }

      case 'export': {
        if (rest.length === 0) {
          const lines = Array.from(this.env.entries())
            .sort(([a], [b]) => a.localeCompare(b))
            .map(([k, v]) => `export ${k}="${v}"`);
          return { stdout: lines.join('\n') + '\n', stderr: '', exitStatus: 0 };
        }
        let err = '';
        let status = 0;
        for (const arg of rest) {
          const eq = arg.indexOf('=');
          if (eq === -1) {
            if (!isValidVarName(arg)) {
              err += `export: '${arg}': not a valid identifier\n`;
              status = 1;
            } else if (!this.env.has(arg) && !inSubshell) {
              this.env.set(arg, '');
            }
          } else {
            const name = arg.slice(0, eq);
            const val = arg.slice(eq + 1);
            if (!isValidVarName(name)) {
              err += `export: '${name}': not a valid identifier\n`;
              status = 1;
            } else if (!inSubshell) {
              this.env.set(name, val);
            }
          }
        }
        return { stdout: '', stderr: err, exitStatus: status };
      }

      case 'unset': {
        let err = '';
        let status = 0;
        for (const name of rest) {
          if (!isValidVarName(name)) {
            err += `unset: '${name}': not a valid identifier\n`;
            status = 1;
          } else if (!inSubshell) {
            this.env.delete(name);
          }
        }
        return { stdout: '', stderr: err, exitStatus: status };
      }

      case 'env': {
        const lines = Array.from(this.env.entries())
          .sort(([a], [b]) => a.localeCompare(b))
          .map(([k, v]) => `${k}=${v}`);
        return { stdout: lines.join('\n') + '\n', stderr: '', exitStatus: 0 };
      }

      case 'history': {
        if (rest[0] === '-c') {
          if (!inSubshell) this.history = [];
          return { stdout: '', stderr: '', exitStatus: 0 };
        }
        const out = this.history.map((entry, idx) => `${idx + 1}  ${entry}`).join('\n');
        return { stdout: out ? out + '\n' : '', stderr: '', exitStatus: 0 };
      }

      case 'clear':
        return { stdout: '', stderr: '', exitStatus: 0, clearRequested: true };

      case 'jobs': {
        if (this.jobs.length === 0) {
          return { stdout: '', stderr: '', exitStatus: 0 };
        }
        const out = this.jobs
          .map((job) => `[${job.id}]  ${job.state}\t\t${job.command}`)
          .join('\n');
        return { stdout: out + '\n', stderr: '', exitStatus: 0 };
      }

      case 'fg': {
        const target = this.findJob(rest[0]);
        if (!target) return { stdout: '', stderr: 'fg: no matching job\n', exitStatus: 1 };
        this.jobs = this.jobs.filter((j) => j.id !== target.id);
        return {
          stdout: `${target.command}\n(simulated foreground completion)\n`,
          stderr: '',
          exitStatus: 0,
        };
      }

      case 'bg': {
        const target = this.findJob(rest[0]);
        if (!target) return { stdout: '', stderr: 'bg: no matching job\n', exitStatus: 1 };
        target.state = 'Running';
        return { stdout: `[${target.id}]  ${target.command} &\n`, stderr: '', exitStatus: 0 };
      }

      case 'sleep':
        return {
          stdout: `(simulated sleep ${rest[0] ?? '1'}s — no real OS process spawned in browser)\n`,
          stderr: '',
          exitStatus: 0,
        };

      case 'whoami':
        return { stdout: `${this.env.get('USER') ?? 'gunjan'}\n`, stderr: '', exitStatus: 0 };

      case 'date':
        return { stdout: `${new Date().toUTCString()}\n`, stderr: '', exitStatus: 0 };

      case 'exit':
        return {
          stdout: 'Browser session remains open. Use "Reset Session" to restore initial files and env.\n',
          stderr: '',
          exitStatus: 0,
        };

      case 'help':
        return {
          stdout:
            'MiniShell Browser Simulation — Supported Commands\n' +
            '  Navigation & Files: pwd, cd, ls [-la], cat, mkdir, touch, rm [-r]\n' +
            '  Text & Pipes:       echo [-n], printf, sort, uniq, wc [-lwc], grep [-i], head, tail\n' +
            '  Environment:        export [K=V], unset <K>, env\n' +
            '  Session & Jobs:     history [-c], clear, jobs, fg [%id], bg [%id], sleep, whoami, date, help\n' +
            '\nSyntax: pipelines (|), redirections (<, >, >>, 2>, 2>>), quotes (\'...\', "..."),\n' +
            'escapes (\\), variables ($VAR, ${VAR}, $?), command lists (;), and background (&).\n' +
            '\nNote: Runs deterministically in-memory. Build the native C++17 shell for real POSIX execution.\n',
          stderr: '',
          exitStatus: 0,
        };

      default:
        return {
          stdout: '',
          stderr: `minishell: ${cmd}: command not found in browser simulation (try 'help' for supported commands)\n`,
          exitStatus: 127,
        };
    }
  }

  private findJob(arg?: string): SimulatedJob | undefined {
    if (!arg) return this.jobs[this.jobs.length - 1];
    const clean = arg.startsWith('%') ? arg.slice(1) : arg;
    const id = Number.parseInt(clean, 10);
    return this.jobs.find((j) => j.id === id);
  }

  private readConcatFiles(
    files: string[],
    home: string,
  ): { text: string; err: string; status: number } {
    let text = '';
    for (const file of files) {
      const abs = this.vfs.resolvePath(this.cwd, file, home);
      const res = this.vfs.readFile(abs);
      if (!res.ok) {
        return { text: '', err: `${file}: ${res.error}\n`, status: 1 };
      }
      text += res.content;
    }
    return { text, err: '', status: 0 };
  }
}
