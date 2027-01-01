import { describe, expect, it } from 'vitest';
import { VirtualFileSystem } from '../../src/simulator/vfs';

describe('VirtualFileSystem', () => {
  it('resolves relative, parent, and home paths', () => {
    const vfs = new VirtualFileSystem();
    const cwd = '/home/gunjan/projects/minishell';
    expect(vfs.resolvePath(cwd, '..', '/home/gunjan')).toBe('/home/gunjan/projects');
    expect(vfs.resolvePath(cwd, '~/projects', '/home/gunjan')).toBe('/home/gunjan/projects');
    expect(vfs.resolvePath(cwd, '/tmp/demo.txt', '/home/gunjan')).toBe('/tmp/demo.txt');
  });

  it('supports write, append, mkdir, and remove', () => {
    const vfs = new VirtualFileSystem();
    expect(vfs.mkdir('/tmp/work').ok).toBe(true);
    expect(vfs.writeFile('/tmp/work/a.txt', 'hello\n', false).ok).toBe(true);
    expect(vfs.writeFile('/tmp/work/a.txt', 'world\n', true).ok).toBe(true);
    expect(vfs.readFile('/tmp/work/a.txt')).toEqual({ ok: true, content: 'hello\nworld\n' });
    expect(vfs.remove('/tmp/work', false).ok).toBe(false);
    expect(vfs.remove('/tmp/work', true).ok).toBe(true);
  });
});
