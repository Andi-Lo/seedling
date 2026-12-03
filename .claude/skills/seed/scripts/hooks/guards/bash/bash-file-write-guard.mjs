/* eslint-disable */
// PreToolUse Bash: deny a command that writes text typed into the command into a file. Pure
// decision function — see `hooks/registry.mjs` for where it runs.
//
// The command is read as shell segments: a heredoc body and a quoted string are never scanned as
// commands, and `$(...)` or backticks are a nested command line read by the same rules. It is not a
// sandbox: `bash -c`, `eval` and variables holding a command are out of reach.

const DISCARD_TARGETS = new Set(['/dev/null', '/dev/stdout', '/dev/stderr']);
const RESERVED_WORDS = new Set([
  '!',
  '{',
  'if',
  'then',
  'else',
  'elif',
  'do',
  'while',
  'until',
  'time',
]);
const PRINTERS = new Set(['echo', 'printf']);
const ASSIGNMENT = /^[A-Za-z_]\w*=/;
const WORD_END = /[ \t\r\n;&|<>()]/;

function emptySegment(pipedFrom, nested) {
  return { words: [], redirects: [], inputs: [], heredocs: [], hereStrings: [], pipedFrom, nested };
}

function isEmpty(segment) {
  return (
    !segment.words.length &&
    !segment.redirects.length &&
    !segment.heredocs.length &&
    !segment.hereStrings.length
  );
}

// Shared with the commit-chain guard. A segment inside `$(...)` or backticks carries
// `nested: true`; it is listed before the segment whose word holds it.
export function parseSegments(source) {
  const segments = [];
  let pos = 0;

  function skipBlanks() {
    while (pos < source.length) {
      if (source[pos] === ' ' || source[pos] === '\t') pos++;
      else if (source[pos] === '\\' && source[pos + 1] === '\n') pos += 2;
      else break;
    }
  }

  function readBraces() {
    const start = pos;
    let depth = 0;
    while (pos < source.length) {
      const ch = source[pos++];
      if (ch === '{') depth++;
      else if (ch === '}' && --depth === 0) break;
    }
    return source.slice(start, pos);
  }

  function readNested(terminator) {
    parseList(terminator);
    return terminator === ')' ? '$(…)' : '`…`';
  }

  function readDoubleQuoted() {
    let value = '';
    pos++;
    while (pos < source.length) {
      const ch = source[pos];
      const next = source[pos + 1];
      if (ch === '"') {
        pos++;
        break;
      }
      if (ch === '\\' && next !== undefined && '"\\$`\n'.includes(next)) {
        if (next !== '\n') value += next;
        pos += 2;
      } else if (ch === '$' && next === '(') {
        pos += 2;
        value += readNested(')');
      } else if (ch === '$' && next === '{') {
        pos++;
        value += `$${readBraces()}`;
      } else if (ch === '`') {
        pos++;
        value += readNested('`');
      } else {
        value += ch;
        pos++;
      }
    }
    return value;
  }

  function readWord(terminator) {
    const start = pos;
    let value = '';
    while (pos < source.length) {
      const ch = source[pos];
      const next = source[pos + 1];
      if (ch === '\\') {
        if (next !== '\n' && next !== undefined) value += next;
        pos += 2;
      } else if (ch === "'") {
        const close = source.indexOf("'", pos + 1);
        const end = close === -1 ? source.length : close;
        value += source.slice(pos + 1, end);
        pos = end + 1;
      } else if (ch === '$' && next === "'") {
        pos += 2;
        while (pos < source.length && source[pos] !== "'") {
          value += source[pos] === '\\' ? (source[++pos] ?? '') : source[pos];
          pos++;
        }
        pos++;
      } else if (ch === '"') {
        value += readDoubleQuoted();
      } else if (ch === '$' && next === '(') {
        pos += 2;
        value += readNested(')');
      } else if (ch === '$' && next === '{') {
        pos++;
        value += `$${readBraces()}`;
      } else if (ch === '`') {
        if (terminator === '`') break;
        pos++;
        value += readNested('`');
      } else if (WORD_END.test(ch)) {
        break;
      } else {
        value += ch;
        pos++;
      }
    }
    return { value, raw: source.slice(start, Math.min(pos, source.length)) };
  }

  function readOutput(segment, terminator) {
    pos++;
    if (source[pos] === '&') {
      pos++;
      skipBlanks();
      const target = readWord(terminator).value;
      if (!/^(\d+|-)$/.test(target)) segment.redirects.push(target);
      return;
    }
    if (source[pos] === '>' || source[pos] === '|') pos++;
    skipBlanks();
    segment.redirects.push(readWord(terminator).value);
  }

  function readInput(segment, pending, terminator) {
    if (source.startsWith('<<<', pos)) {
      pos += 3;
      skipBlanks();
      segment.hereStrings.push(readWord(terminator).value);
      return;
    }
    if (source.startsWith('<<', pos)) {
      pos += 2;
      const strip = source[pos] === '-';
      if (strip) pos++;
      skipBlanks();
      const heredoc = { delimiter: readWord(terminator).value, strip, body: '' };
      segment.heredocs.push(heredoc);
      pending.push(heredoc);
      return;
    }
    pos++;
    const duplicates = source[pos] === '&';
    if (duplicates || source[pos] === '>') pos++;
    skipBlanks();
    const inputFile = readWord(terminator).value;
    if (!duplicates) segment.inputs.push(inputFile);
  }

  // Inside `$(...)` bash also ends a heredoc on a `EOF)` line, closing the substitution with it.
  function readBodies(pending, terminator) {
    for (const heredoc of pending) {
      while (pos < source.length) {
        const lineEnd = source.indexOf('\n', pos);
        const stop = lineEnd === -1 ? source.length : lineEnd;
        const line = source.slice(pos, stop).replace(/\r$/, '');
        const candidate = heredoc.strip ? line.replace(/^\t+/, '') : line;
        if (candidate === heredoc.delimiter) {
          pos = stop + 1;
          break;
        }
        if (terminator === ')' && candidate.trimEnd() === `${heredoc.delimiter})`) {
          pos += line.lastIndexOf(')');
          break;
        }
        heredoc.body += `${line}\n`;
        pos = stop + 1;
      }
    }
  }

  function parseList(terminator) {
    const nested = terminator !== null;
    let segment = emptySegment(null, nested);
    let pending = [];
    let depth = 0;
    const end = (piped) => {
      const finished = segment;
      if (!isEmpty(finished)) segments.push(finished);
      segment = emptySegment(piped ? finished : null, nested);
    };
    while (pos < source.length) {
      const ch = source[pos];
      const next = source[pos + 1];
      if (ch === terminator && (terminator !== ')' || depth === 0)) {
        pos++;
        break;
      }
      if (ch === '\n') {
        pos++;
        readBodies(pending, terminator);
        pending = [];
        end(false);
      } else if (ch === ' ' || ch === '\t' || ch === '\r') {
        pos++;
      } else if (ch === '\\' && next === '\n') {
        pos += 2;
      } else if (ch === '#') {
        while (pos < source.length && source[pos] !== '\n') pos++;
      } else if (ch === ';' || (ch === '&' && next === '&')) {
        pos += ch === '&' ? 2 : 1;
        end(false);
      } else if (ch === '&' && next === '>') {
        pos++;
        readOutput(segment, terminator);
      } else if (ch === '&') {
        pos++;
        end(false);
      } else if (ch === '|') {
        pos += next === '|' || next === '&' ? 2 : 1;
        end(next !== '|');
      } else if (ch === '(') {
        depth++;
        pos++;
        end(false);
      } else if (ch === ')') {
        depth = Math.max(0, depth - 1);
        pos++;
        end(false);
      } else if (ch === '>') {
        readOutput(segment, terminator);
      } else if (ch === '<') {
        readInput(segment, pending, terminator);
      } else {
        const word = readWord(terminator);
        if (word.raw === '') pos++;
        else if (/^\d+$/.test(word.raw) && (source[pos] === '>' || source[pos] === '<')) continue;
        else segment.words.push(word);
      }
    }
    end(false);
  }

  parseList(null);
  return segments;
}

export function commandOf(segment) {
  const { words } = segment;
  let index = 0;
  while (
    index < words.length &&
    (ASSIGNMENT.test(words[index].raw) || RESERVED_WORDS.has(words[index].raw))
  ) {
    index++;
  }
  if (index >= words.length) return { name: null, args: [] };
  const name = words[index].value
    .split(/[\\/]/)
    .pop()
    .replace(/\.exe$/i, '');
  return { name, args: words.slice(index + 1).map((word) => word.value) };
}

function writesToFile(segment) {
  return segment.redirects.some((target) => !DISCARD_TARGETS.has(target));
}

function hasHeredocInput(segment) {
  return segment.heredocs.length > 0 || segment.hereStrings.length > 0;
}

function fileOperands(args) {
  return args.filter((arg) => arg !== '-' && !arg.startsWith('-') && !DISCARD_TARGETS.has(arg));
}

function readsOnlyStdin(segment, args) {
  return fileOperands(args).length === 0 && segment.inputs.length === 0;
}

function textTypedIntoCommand(segment) {
  if (hasHeredocInput(segment)) {
    return [...segment.heredocs.map((heredoc) => heredoc.body), ...segment.hereStrings].join('\n');
  }
  const upstream = segment.pipedFrom;
  if (!upstream) return null;
  const { name, args } = commandOf(upstream);
  if (PRINTERS.has(name)) return args.join(' ');
  if (name === 'cat' && readsOnlyStdin(upstream, args) && hasHeredocInput(upstream)) {
    return textTypedIntoCommand({ ...upstream, pipedFrom: null });
  }
  return null;
}

const NODE_WRITE_API = /\b(?:write|append)File(?:Sync)?\b|\bcreateWriteStream\b/;
// `open(path, mode)` with a call allowed in the path; `Path.open(mode)` takes the mode first.
const PYTHON_WRITE_API =
  /\bopen\s*\((?:[^()]|\([^()]*\))*?,\s*(?:mode\s*=\s*)?['"][rbt+]*[wax][rbt+]*['"]|\.open\s*\(\s*(?:mode\s*=\s*)?['"][rbt+]*[wax][rbt+]*['"]|\bwrite_(?:text|bytes)\s*\(/;
const PYTHON = /^(?:python[\d.]*|py)$/;
const NODE_VALUE_OPTIONS = new Set([
  '-r',
  '--require',
  '--import',
  '--loader',
  '--experimental-loader',
  '-C',
  '--conditions',
  '--input-type',
  '--env-file',
]);

function inlineNodeScript(segment, args) {
  for (let index = 0; index < args.length; index++) {
    const arg = args[index];
    if (/^-(?:e|p|pe|ep)$|^--(?:eval|print)$/.test(arg)) return args[index + 1] ?? '';
    const joined = /^--(?:eval|print)=([\s\S]*)$/.exec(arg);
    if (joined) return joined[1];
    if (NODE_VALUE_OPTIONS.has(arg)) index++;
    else if (arg === '-') return textTypedIntoCommand(segment);
    else if (!arg.startsWith('-')) return null;
  }
  return textTypedIntoCommand(segment);
}

function inlinePythonScript(segment, args) {
  for (let index = 0; index < args.length; index++) {
    const arg = args[index];
    if (/^-[A-Za-z]*c$/.test(arg)) return args[index + 1] ?? '';
    if (arg === '-W' || arg === '-X') index++;
    else if (arg === '-') return textTypedIntoCommand(segment);
    else if (arg === '-m' || !arg.startsWith('-')) return null;
  }
  return textTypedIntoCommand(segment);
}

function writesFromInlineScript(segment, { name, args }) {
  if (name === 'node' || name === 'nodejs') {
    const script = inlineNodeScript(segment, args);
    return script !== null && (writesToFile(segment) || NODE_WRITE_API.test(script));
  }
  if (PYTHON.test(name ?? '')) {
    const script = inlinePythonScript(segment, args);
    return script !== null && (writesToFile(segment) || PYTHON_WRITE_API.test(script));
  }
  return false;
}

// Short options that take a value end the flag cluster: `-Ilib` and `-e` hold no `i` flag.
const VALUE_FLAGS = { sed: 'efl', perl: 'eEIMmxdCV' };

function editsInPlace(name, arg) {
  if (name === 'sed' && /^--in-place(?:=|$)/.test(arg)) return true;
  if (!/^-[^-]/.test(arg)) return false;
  for (const flag of arg.slice(1)) {
    if (flag === 'i') return true;
    if (VALUE_FLAGS[name].includes(flag)) return false;
  }
  return false;
}

const FORMS = [
  {
    name: 'a heredoc or here-string into a file',
    matches: (segment) => hasHeredocInput(segment) && writesToFile(segment),
  },
  {
    name: '`cat` into a file',
    matches: (segment, { name, args }) =>
      name === 'cat' &&
      readsOnlyStdin(segment, args) &&
      writesToFile(segment) &&
      (!segment.pipedFrom || textTypedIntoCommand(segment) !== null),
  },
  {
    name: '`tee` fed from the command',
    matches: (segment, { name, args }) =>
      name === 'tee' && fileOperands(args).length > 0 && textTypedIntoCommand(segment) !== null,
  },
  {
    name: '`echo`/`printf` into a file',
    matches: (segment, { name }) => PRINTERS.has(name) && writesToFile(segment),
  },
  {
    name: 'an inline script that writes a file',
    matches: writesFromInlineScript,
  },
  {
    name: 'an in-place edit (`sed -i` or `perl -i`)',
    matches: (segment, { name, args }) =>
      (name === 'sed' || name === 'perl') && args.some((arg) => editsInPlace(name, arg)),
  },
];

function matchedForm(segments) {
  for (const segment of segments) {
    const command = commandOf(segment);
    const form = FORMS.find((candidate) => candidate.matches(segment, command));
    if (form) return form.name;
  }
  return null;
}

export function planBashFileWriteGuard(command) {
  if (!command) return { deny: false };

  const form = matchedForm(parseSegments(command));
  if (!form) return { deny: false };

  return {
    deny: true,
    reason:
      `Bash file-write guard: ${form}. A file's text goes through the Write or Edit tool; Bash ` +
      "only redirects a program's output. Use Write or Edit, or Write a script file and run it " +
      'with node: shell quoting garbles backslashes, backticks and quotes, and a Bash write ' +
      `skips the edit hooks: ${command}`,
  };
}
