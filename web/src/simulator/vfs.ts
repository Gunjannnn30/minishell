export interface VfsFile {
  kind: 'file';
  content: string;
}

export interface VfsDir {
  kind: 'dir';
  children: Map<string, VfsNode>;
}

export type VfsNode = VfsFile | VfsDir;

function makeDir(entries: Record<string, VfsNode> = {}): VfsDir {
  return { kind: 'dir', children: new Map(Object.entries(entries)) };
}

function makeFile(content: string): VfsFile {
  return { kind: 'file', content };
}

export class VirtualFileSystem {
  private root: VfsDir;

  constructor() {
    this.root = this.createInitialTree();
  }

  private createInitialTree(): VfsDir {
    return makeDir({
      home: makeDir({
        gunjan: makeDir({
          projects: makeDir({
            minishell: makeDir({
              'README.md': makeFile(
                '# MiniShell\n' +
                  'A Unix-style C++17 shell with POSIX processes, pipelines, and redirection.\n' +
                  'Try running: ls | sort  or  cat notes.txt | wc -l\n',
              ),
              'notes.txt': makeFile(
                'lexer.cpp\n' +
                  'parser.cpp\n' +
                  'executor.cpp\n' +
                  'pipeline.cpp\n' +
                  'redirection.cpp\n' +
                  'lexer.cpp\n',
              ),
              'CMakeLists.txt': makeFile(
                'cmake_minimum_required(VERSION 3.16)\n' +
                  'project(MiniShell VERSION 1.0.0 LANGUAGES CXX)\n' +
                  'set(CMAKE_CXX_STANDARD 17)\n',
              ),
              native: makeDir({
                src: makeDir({
                  'main.cpp': makeFile('int main(int argc, char** argv) {\n    minishell::Shell shell;\n    return shell.run_interactive();\n}\n'),
                  'lexer.cpp': makeFile('// Tokenizes quotes, escapes, pipelines, and redirections.\n'),
                  'parser.cpp': makeFile('// Builds CommandList / Pipeline AST from tokens.\n'),
                  'pipeline.cpp': makeFile('// Orchestrates pipe(), fork(), dup2(), and waitpid().\n'),
                  'redirection.cpp': makeFile('// Applies <, >, >>, 2>, and 2>> using RAII UniqueFd.\n'),
                }),
              }),
              docs: makeDir({
                'architecture.md': makeFile('Input -> Lexer -> Parser -> Executor -> Builtins / Processes / Pipelines\n'),
                'commands.md': makeFile('cd, pwd, echo, export, unset, env, history, clear, jobs, fg, bg, help, exit\n'),
              }),
            }),
          }),
        }),
      }),
      tmp: makeDir({}),
    });
  }

  reset(): void {
    this.root = this.createInitialTree();
  }

  resolvePath(cwd: string, inputPath: string, home: string): string {
    let raw = inputPath;
    if (raw === '~') {
      raw = home;
    } else if (raw.startsWith('~/')) {
      raw = home + raw.slice(1);
    }

    const combined = raw.startsWith('/') ? raw : `${cwd}/${raw}`;
    const parts = combined.split('/');
    const stack: string[] = [];

    for (const part of parts) {
      if (!part || part === '.') continue;
      if (part === '..') {
        stack.pop();
      } else {
        stack.push(part);
      }
    }

    return '/' + stack.join('/');
  }

  getNode(absPath: string): VfsNode | null {
    if (absPath === '/') return this.root;
    const segments = absPath.split('/').filter(Boolean);
    let current: VfsNode = this.root;
    for (const seg of segments) {
      if (current.kind !== 'dir') return null;
      const next = current.children.get(seg);
      if (!next) return null;
      current = next;
    }
    return current;
  }

  private getParentAndName(absPath: string): { parent: VfsDir; name: string } | null {
    const segments = absPath.split('/').filter(Boolean);
    if (segments.length === 0) return null;
    const name = segments.pop()!;
    const parentPath = '/' + segments.join('/');
    const parentNode = this.getNode(parentPath);
    if (!parentNode || parentNode.kind !== 'dir') return null;
    return { parent: parentNode, name };
  }

  listDir(absPath: string): { ok: true; entries: Array<{ name: string; kind: 'file' | 'dir' }> } | { ok: false; error: string } {
    const node = this.getNode(absPath);
    if (!node) return { ok: false, error: 'No such file or directory' };
    if (node.kind === 'file') {
      const segs = absPath.split('/').filter(Boolean);
      return { ok: true, entries: [{ name: segs[segs.length - 1] ?? absPath, kind: 'file' }] };
    }
    const entries = Array.from(node.children.entries())
      .map(([name, child]) => ({ name, kind: child.kind }))
      .sort((a, b) => a.name.localeCompare(b.name));
    return { ok: true, entries };
  }

  readFile(absPath: string): { ok: true; content: string } | { ok: false; error: string } {
    const node = this.getNode(absPath);
    if (!node) return { ok: false, error: 'No such file or directory' };
    if (node.kind === 'dir') return { ok: false, error: 'Is a directory' };
    return { ok: true, content: node.content };
  }

  writeFile(absPath: string, content: string, append: boolean): { ok: true } | { ok: false; error: string } {
    const info = this.getParentAndName(absPath);
    if (!info) return { ok: false, error: 'No such file or directory' };
    const existing = info.parent.children.get(info.name);
    if (existing && existing.kind === 'dir') {
      return { ok: false, error: 'Is a directory' };
    }
    if (append && existing && existing.kind === 'file') {
      existing.content += content;
    } else {
      info.parent.children.set(info.name, makeFile(content));
    }
    return { ok: true };
  }

  mkdir(absPath: string): { ok: true } | { ok: false; error: string } {
    const info = this.getParentAndName(absPath);
    if (!info) return { ok: false, error: 'No such file or directory' };
    if (info.parent.children.has(info.name)) {
      return { ok: false, error: 'File exists' };
    }
    info.parent.children.set(info.name, makeDir());
    return { ok: true };
  }

  touch(absPath: string): { ok: true } | { ok: false; error: string } {
    const existing = this.getNode(absPath);
    if (existing) return { ok: true };
    return this.writeFile(absPath, '', false);
  }

  remove(absPath: string, recursive: boolean): { ok: true } | { ok: false; error: string } {
    if (absPath === '/') return { ok: false, error: 'Refusing to remove root directory' };
    const info = this.getParentAndName(absPath);
    if (!info) return { ok: false, error: 'No such file or directory' };
    const target = info.parent.children.get(info.name);
    if (!target) return { ok: false, error: 'No such file or directory' };
    if (target.kind === 'dir' && !recursive) {
      return { ok: false, error: 'Is a directory (use -r)' };
    }
    info.parent.children.delete(info.name);
    return { ok: true };
  }
}
