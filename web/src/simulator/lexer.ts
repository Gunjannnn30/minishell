import type { LexResult, Token, WordPart } from '../types/shell';

function isWhitespace(ch: string): boolean {
  return ch === ' ' || ch === '\t' || ch === '\r' || ch === '\n';
}

function isOperatorStart(ch: string): boolean {
  return ch === '|' || ch === '<' || ch === '>' || ch === '&' || ch === ';';
}

function appendPart(parts: WordPart[], text: string, expandable: boolean): void {
  if (!text) return;
  const last = parts[parts.length - 1];
  if (last && last.expandable === expandable) {
    last.text += text;
  } else {
    parts.push({ text, expandable });
  }
}

export function tokenRawText(token: Token): string {
  return token.parts.map((part) => part.text).join('');
}

export function tokenize(input: string): LexResult {
  const tokens: Token[] = [];
  let i = 0;
  const n = input.length;

  while (i < n) {
    while (i < n && isWhitespace(input[i])) {
      i += 1;
    }
    if (i >= n) break;

    const tokenStart = i;
    const ch = input[i];

    // Comments start with an unquoted '#' at the beginning of a word.
    if (ch === '#') {
      while (i < n && input[i] !== '\n') {
        i += 1;
      }
      continue;
    }

    // Stderr redirection operators: 2> and 2>> when starting an unquoted token.
    if (ch === '2' && i + 1 < n && input[i + 1] === '>') {
      if (i + 2 < n && input[i + 2] === '>') {
        tokens.push({
          kind: 'redirect_err_append',
          parts: [{ text: '2>>', expandable: false }],
          position: tokenStart,
        });
        i += 3;
      } else {
        tokens.push({
          kind: 'redirect_err',
          parts: [{ text: '2>', expandable: false }],
          position: tokenStart,
        });
        i += 2;
      }
      continue;
    }

    if (isOperatorStart(ch)) {
      if (ch === '|') {
        tokens.push({ kind: 'pipe', parts: [{ text: '|', expandable: false }], position: tokenStart });
        i += 1;
      } else if (ch === '<') {
        tokens.push({ kind: 'redirect_in', parts: [{ text: '<', expandable: false }], position: tokenStart });
        i += 1;
      } else if (ch === '>') {
        if (i + 1 < n && input[i + 1] === '>') {
          tokens.push({ kind: 'redirect_out_append', parts: [{ text: '>>', expandable: false }], position: tokenStart });
          i += 2;
        } else {
          tokens.push({ kind: 'redirect_out', parts: [{ text: '>', expandable: false }], position: tokenStart });
          i += 1;
        }
      } else if (ch === '&') {
        tokens.push({ kind: 'background', parts: [{ text: '&', expandable: false }], position: tokenStart });
        i += 1;
      } else {
        tokens.push({ kind: 'semicolon', parts: [{ text: ';', expandable: false }], position: tokenStart });
        i += 1;
      }
      continue;
    }

    const parts: WordPart[] = [];
    let hadQuotes = false;

    while (i < n && !isWhitespace(input[i]) && !isOperatorStart(input[i])) {
      const cur = input[i];

      if (cur === "'") {
        hadQuotes = true;
        const quotePos = i;
        i += 1;
        const start = i;
        while (i < n && input[i] !== "'") {
          i += 1;
        }
        if (i >= n) {
          return {
            ok: false,
            tokens: [],
            error: 'Unterminated single quote',
            errorPosition: quotePos,
          };
        }
        appendPart(parts, input.slice(start, i), false);
        i += 1;
      } else if (cur === '"') {
        hadQuotes = true;
        const quotePos = i;
        i += 1;
        let closed = false;
        while (i < n) {
          if (input[i] === '"') {
            i += 1;
            closed = true;
            break;
          }
          if (input[i] === '\\') {
            if (i + 1 >= n) {
              return {
                ok: false,
                tokens: [],
                error: 'Trailing escape sequence inside double quotes',
                errorPosition: i,
              };
            }
            const next = input[i + 1];
            if (next === '"' || next === '\\' || next === '$' || next === '`') {
              appendPart(parts, next, false);
              i += 2;
            } else if (next === '\n') {
              i += 2;
            } else {
              appendPart(parts, '\\' + next, false);
              i += 2;
            }
          } else {
            appendPart(parts, input[i], true);
            i += 1;
          }
        }
        if (!closed) {
          return {
            ok: false,
            tokens: [],
            error: 'Unterminated double quote',
            errorPosition: quotePos,
          };
        }
      } else if (cur === '\\') {
        if (i + 1 >= n) {
          return {
            ok: false,
            tokens: [],
            error: 'Trailing escape character at end of input',
            errorPosition: i,
          };
        }
        const next = input[i + 1];
        if (next === '\n') {
          i += 2;
        } else {
          appendPart(parts, next, false);
          i += 2;
        }
      } else {
        appendPart(parts, cur, true);
        i += 1;
      }
    }

    if (hadQuotes && parts.length === 0) {
      parts.push({ text: '', expandable: false });
    }
    tokens.push({ kind: 'word', parts, position: tokenStart });
  }

  return { ok: true, tokens };
}
