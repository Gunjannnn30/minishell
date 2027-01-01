import { describe, expect, it } from 'vitest';
import { tokenize } from '../../src/simulator/lexer';
import { parse } from '../../src/simulator/parser';

describe('parser', () => {
  it('parses multi-stage pipelines and background jobs', () => {
    const lex = tokenize('cat notes.txt | sort | uniq &');
    expect(lex.ok).toBe(true);
    const parsed = parse(lex.tokens);
    expect(parsed.ok).toBe(true);
    expect(parsed.commandList.pipelines).toHaveLength(1);
    expect(parsed.commandList.pipelines[0].commands).toHaveLength(3);
    expect(parsed.commandList.pipelines[0].background).toBe(true);
  });

  it('parses semicolon lists', () => {
    const lex = tokenize('echo one; echo two;');
    const parsed = parse(lex.tokens);
    expect(parsed.ok).toBe(true);
    expect(parsed.commandList.pipelines).toHaveLength(2);
  });

  it('rejects malformed pipelines and redirections', () => {
    for (const bad of ['| ls', 'ls |', 'ls | | cat', 'echo hi >', 'sort <', 'ls 2>', '&']) {
      const lex = tokenize(bad);
      expect(lex.ok).toBe(true);
      expect(parse(lex.tokens).ok, bad).toBe(false);
    }
  });
});
