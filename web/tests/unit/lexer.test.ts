import { describe, expect, it } from 'vitest';
import { tokenize, tokenRawText } from '../../src/simulator/lexer';

describe('lexer', () => {
  it('handles empty and whitespace input', () => {
    expect(tokenize('').tokens).toEqual([]);
    expect(tokenize('   \t\n  ').tokens).toEqual([]);
  });

  it('parses quotes and escapes faithfully', () => {
    const res = tokenize('echo "Hello   MiniShell" \'$HOME\' a\\ b');
    expect(res.ok).toBe(true);
    expect(res.tokens.map(tokenRawText)).toEqual(['echo', 'Hello   MiniShell', '$HOME', 'a b']);
    expect(res.tokens[2].parts[0].expandable).toBe(false);
  });

  it('handles 2> only at start of unquoted token', () => {
    const res1 = tokenize('ls missing 2> errors.txt');
    expect(res1.ok).toBe(true);
    expect(res1.tokens[2].kind).toBe('redirect_err');

    const res2 = tokenize('echo foo2>bar.txt');
    expect(res2.ok).toBe(true);
    expect(res2.tokens.map(tokenRawText)).toEqual(['echo', 'foo2', '>', 'bar.txt']);
  });

  it('rejects unterminated quotes and trailing escapes', () => {
    expect(tokenize("echo 'oops").ok).toBe(false);
    expect(tokenize('echo "oops').ok).toBe(false);
    expect(tokenize('echo oops\\').ok).toBe(false);
  });
});
