import type {
  ParseResult,
  Pipeline,
  RedirectionKind,
  SimpleCommand,
  Token,
  TokenKind,
} from '../types/shell';
import { tokenRawText } from './lexer';

function isRedirection(kind: TokenKind): boolean {
  return (
    kind === 'redirect_in' ||
    kind === 'redirect_out' ||
    kind === 'redirect_out_append' ||
    kind === 'redirect_err' ||
    kind === 'redirect_err_append'
  );
}

function toRedirectionKind(kind: TokenKind): RedirectionKind {
  switch (kind) {
    case 'redirect_in':
      return 'in';
    case 'redirect_out':
      return 'out_trunc';
    case 'redirect_out_append':
      return 'out_append';
    case 'redirect_err':
      return 'err_trunc';
    case 'redirect_err_append':
    default:
      return 'err_append';
  }
}

function tokenLabel(token: Token): string {
  switch (token.kind) {
    case 'pipe':
      return "'|'";
    case 'redirect_in':
      return "'<'";
    case 'redirect_out':
      return "'>'";
    case 'redirect_out_append':
      return "'>>'";
    case 'redirect_err':
      return "'2>'";
    case 'redirect_err_append':
      return "'2>>'";
    case 'background':
      return "'&'";
    case 'semicolon':
      return "';'";
    case 'word':
      return `'${tokenRawText(token)}'`;
  }
}

export function parse(tokens: Token[]): ParseResult {
  const pipelines: Pipeline[] = [];
  if (tokens.length === 0) {
    return { ok: true, commandList: { pipelines } };
  }

  let i = 0;
  const n = tokens.length;

  while (i < n) {
    if (tokens[i].kind === 'semicolon') {
      i += 1;
      continue;
    }

    if (tokens[i].kind === 'pipe' || tokens[i].kind === 'background') {
      return {
        ok: false,
        commandList: { pipelines: [] },
        error: `Syntax error near unexpected token ${tokenLabel(tokens[i])}`,
        errorPosition: tokens[i].position,
      };
    }

    const pipeline: Pipeline = { commands: [], background: false };
    let expectCommand = true;

    while (i < n) {
      const tok = tokens[i];
      if (tok.kind === 'semicolon') {
        i += 1;
        break;
      }
      if (tok.kind === 'background') {
        pipeline.background = true;
        i += 1;
        break;
      }

      const cmd: SimpleCommand = { argParts: [], redirections: [] };

      while (i < n) {
        const cur = tokens[i];
        if (cur.kind === 'word') {
          cmd.argParts.push(cur.parts);
          i += 1;
        } else if (isRedirection(cur.kind)) {
          const rkind = cur.kind;
          const rpos = cur.position;
          i += 1;
          if (i >= n || tokens[i].kind !== 'word') {
            return {
              ok: false,
              commandList: { pipelines: [] },
              error: `Syntax error: expected filename after ${tokenLabel(cur)}`,
              errorPosition: i < n ? tokens[i].position : rpos,
            };
          }
          cmd.redirections.push({
            kind: toRedirectionKind(rkind),
            targetParts: tokens[i].parts,
          });
          i += 1;
        } else {
          break;
        }
      }

      if (cmd.argParts.length === 0 && cmd.redirections.length === 0) {
        return {
          ok: false,
          commandList: { pipelines: [] },
          error:
            i < n
              ? `Syntax error near unexpected token ${tokenLabel(tokens[i])}`
              : 'Syntax error: unexpected end of input',
          errorPosition: i < n ? tokens[i].position : 0,
        };
      }

      pipeline.commands.push(cmd);
      expectCommand = false;

      if (i < n && tokens[i].kind === 'pipe') {
        const pipePos = tokens[i].position;
        i += 1;
        expectCommand = true;
        if (
          i >= n ||
          tokens[i].kind === 'pipe' ||
          tokens[i].kind === 'semicolon' ||
          tokens[i].kind === 'background'
        ) {
          return {
            ok: false,
            commandList: { pipelines: [] },
            error: "Syntax error: expected command after '|'",
            errorPosition: i < n ? tokens[i].position : pipePos,
          };
        }
      } else if (i < n && tokens[i].kind === 'background') {
        pipeline.background = true;
        i += 1;
        break;
      } else if (i < n && tokens[i].kind === 'semicolon') {
        i += 1;
        break;
      } else {
        break;
      }
    }

    if (expectCommand || pipeline.commands.length === 0) {
      return {
        ok: false,
        commandList: { pipelines: [] },
        error: 'Syntax error: incomplete pipeline',
      };
    }

    pipelines.push(pipeline);
  }

  return { ok: true, commandList: { pipelines } };
}
