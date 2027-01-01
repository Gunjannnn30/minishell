import { describe, expect, it } from 'vitest';
import { MiniShellSimulator } from '../../src/simulator/shell';

describe('MiniShellSimulator', () => {
  it('runs pipelines and redirections', () => {
    const sim = new MiniShellSimulator();
    expect(sim.execute('cat notes.txt | sort | uniq').stdout).toBe(
      'executor.cpp\nlexer.cpp\nparser.cpp\npipeline.cpp\nredirection.cpp\n',
    );
    expect(sim.execute('cat notes.txt | wc -l').stdout).toBe('6\n');
    expect(sim.execute('echo hello > demo.txt').exitStatus).toBe(0);
    expect(sim.execute('echo world >> demo.txt').exitStatus).toBe(0);
    expect(sim.execute('cat demo.txt').stdout).toBe('hello\nworld\n');
  });

  it('captures stderr redirection', () => {
    const sim = new MiniShellSimulator();
    const res = sim.execute('ls missing 2> errors.txt');
    expect(res.stderr).toBe('');
    expect(sim.execute('cat errors.txt').stdout).toContain('No such file or directory');
  });

  it('handles export, unset, quoting, and cd', () => {
    const sim = new MiniShellSimulator();
    sim.execute('export PROJECT_NAME=MiniShell');
    expect(sim.execute('echo "$PROJECT_NAME" \'$PROJECT_NAME\'').stdout).toBe('MiniShell $PROJECT_NAME\n');
    sim.execute('unset PROJECT_NAME');
    expect(sim.execute('echo "[$PROJECT_NAME]"').stdout).toBe('[]\n');

    expect(sim.execute('cd ..').exitStatus).toBe(0);
    expect(sim.execute('pwd').stdout).toBe('/home/gunjan/projects\n');
  });

  it('returns helpful error for unsupported commands and skips sensitive history', () => {
    const sim = new MiniShellSimulator();
    const res = sim.execute('docker ps');
    expect(res.exitStatus).toBe(127);
    expect(res.stderr).toContain('browser simulation');

    sim.execute('export API_KEY=secretvalue');
    expect(sim.getHistory().join('\n')).not.toContain('API_KEY');
  });

  it('resets state cleanly', () => {
    const sim = new MiniShellSimulator();
    sim.execute('echo temp > ephemeral.txt');
    sim.execute('export TMPVAR=123');
    sim.reset();
    expect(sim.execute('cat ephemeral.txt').exitStatus).toBe(1);
    expect(sim.execute('echo "[$TMPVAR]"').stdout).toBe('[]\n');
  });
});
