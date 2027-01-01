export interface WordPart {
  text: string;
  expandable: boolean;
}

export type TokenKind =
  | 'word'
  | 'pipe'
  | 'redirect_in'
  | 'redirect_out'
  | 'redirect_out_append'
  | 'redirect_err'
  | 'redirect_err_append'
  | 'background'
  | 'semicolon';

export interface Token {
  kind: TokenKind;
  parts: WordPart[];
  position: number;
}

export type RedirectionKind =
  | 'in'
  | 'out_trunc'
  | 'out_append'
  | 'err_trunc'
  | 'err_append';

export interface Redirection {
  kind: RedirectionKind;
  targetParts: WordPart[];
}

export interface SimpleCommand {
  argParts: WordPart[][];
  redirections: Redirection[];
}

export interface ExpandedRedirection {
  kind: RedirectionKind;
  target: string;
}

export interface ExpandedCommand {
  args: string[];
  redirections: ExpandedRedirection[];
}

export interface Pipeline {
  commands: SimpleCommand[];
  background: boolean;
}

export interface CommandList {
  pipelines: Pipeline[];
}

export interface LexResult {
  ok: boolean;
  tokens: Token[];
  error?: string;
  errorPosition?: number;
}

export interface ParseResult {
  ok: boolean;
  commandList: CommandList;
  error?: string;
  errorPosition?: number;
}

export interface SimulatedJob {
  id: number;
  pid: number;
  command: string;
  state: 'Running' | 'Stopped' | 'Done';
}

export interface ProcessNode {
  id: string;
  pid: number;
  label: string;
  role: 'shell' | 'builtin' | 'process' | 'pipe' | 'file';
  detail: string;
  syscalls: string[];
  children?: ProcessNode[];
}

export interface ExecutionResult {
  stdout: string;
  stderr: string;
  exitStatus: number;
  clearRequested?: boolean;
  processTree: ProcessNode | null;
  explanation: string;
}

export interface ExampleCommand {
  id: string;
  category: 'Basics' | 'Pipelines' | 'Redirection' | 'Variables' | 'Processes';
  label: string;
  command: string;
  summary: string;
  nativeNote: string;
}

export type AppRoute = 'overview' | 'playground' | 'architecture' | 'docs' | 'case-study';
