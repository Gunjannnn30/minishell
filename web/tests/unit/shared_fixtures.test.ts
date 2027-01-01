import { describe, expect, it } from 'vitest';
import fixtures from '../../../fixtures/shared_cases.json';
import { tokenize, tokenRawText } from '../../src/simulator/lexer';
import { parse } from '../../src/simulator/parser';
import { MiniShellSimulator } from '../../src/simulator/shell';

describe('shared_cases.json cross-runtime contract', () => {
  for (const tc of fixtures.lexer_cases) {
    it(`lexer: ${tc.name}`, () => {
      const res = tokenize(tc.input);
      expect(res.ok).toBe(tc.ok);
      if (tc.ok && tc.tokens) {
        expect(res.tokens.map(tokenRawText)).toEqual(tc.tokens);
      } else if (!tc.ok && tc.error_contains) {
        expect((res.error ?? '').toLowerCase()).toContain(tc.error_contains);
      }
    });
  }

  for (const tc of fixtures.expansion_cases) {
    it(`expansion: ${tc.name}`, () => {
      const sim = new MiniShellSimulator();
      for (const [key, value] of Object.entries(tc.env)) {
        if (typeof value === 'string') {
          sim.setEnv(key, value);
        }
      }
      sim.setLastStatus(tc.last_status);
      const res = sim.execute(tc.input, false);
      expect(res.stdout).toBe(tc.expected_stdout);
    });
  }

  for (const tc of fixtures.syntax_error_cases) {
    it(`syntax error: ${tc.name}`, () => {
      const lex = tokenize(tc.input);
      expect(lex.ok).toBe(true);
      expect(parse(lex.tokens).ok).toBe(false);
    });
  }
});
