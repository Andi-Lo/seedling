// Seedling's, overwritten on every apply -- local edits are lost. Project changes go to CLAUDE.md.
// PreToolUse Bash: deny an unscoped or unbounded `find` invocation before it runs. Pure decision
// function — see .claude/hooks/unbounded-find-guard.mjs for the stdin/stdout CLI wrapper.
//
// `find` as a shell command token: start of command, or after a shell operator/subshell paren,
// optionally followed by whitespace, then the literal word `find`. Excludes `findstr`, and
// excludes `find` appearing as a bare argument to some other command (e.g. `cat find-guard.mjs`),
// since neither position is preceded by an operator or the command start.
const FIND_COMMAND = /(?:^\s*|[;&|(]\s*)find(?=\s|$)/;
const SEGMENT_BOUNDARY = /\|\||\||&&|;/;
const FIRST_TOKEN = /^\s*(?:"([^"]*)"|'([^']*)'|(\S+))/;
const BARE_DRIVE_LETTER = /^[A-Za-z]:[\\/]?$/;
const DEPTH_BOUND = /-maxdepth\b|-prune\b/;

function firstArgument(segment) {
  const match = FIRST_TOKEN.exec(segment);
  if (!match) return undefined;
  return match[1] ?? match[2] ?? match[3];
}

function isUnscopedPath(pathArg) {
  if (pathArg === undefined) return true;
  if (pathArg.startsWith('-')) return true;
  if (pathArg === '/' || pathArg === '.') return true;
  return BARE_DRIVE_LETTER.test(pathArg);
}

export function planUnboundedFindGuard(command) {
  if (!command) return { deny: false };

  const invocation = FIND_COMMAND.exec(command);
  if (!invocation) return { deny: false };

  const afterFind = command.slice(invocation.index + invocation[0].length);
  const boundary = SEGMENT_BOUNDARY.exec(afterFind);
  const segment = boundary ? afterFind.slice(0, boundary.index) : afterFind;

  const unscoped = isUnscopedPath(firstArgument(segment));
  const depthBound = DEPTH_BOUND.test(segment);
  if (!unscoped && depthBound) return { deny: false };

  return {
    deny: true,
    reason:
      "An unscoped or unbounded 'find' can outlive Bash's timeout as an orphaned process " +
      '(no process-tree kill on Windows/Git Bash) and has hung for 10+ minutes in the wild. ' +
      "Use the Glob tool instead, or add both a scoped path and '-maxdepth' if 'find' is genuinely " +
      `needed: ${command}`,
  };
}
