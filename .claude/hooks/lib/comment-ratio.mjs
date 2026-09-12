// Seedling's, overwritten on every apply -- local edits are lost. Project changes go to CLAUDE.md.
// PostToolUse Write|Edit: block a comment run that is disproportionate to the code it precedes.
// Pure decision function — see .claude/hooks/comment-ratio-gate.mjs for the stdin/stdout CLI wrapper.
import { normalizeSlashes } from './paths.mjs';

const COMMENT_LINE = /^\s*(\/\/|\/\*|\*)/;
const SCORED_EXTENSION = /\.(mjs|js)$/;

// Claude Code hands hooks absolute paths; exemptFiles are repo-relative.
function isSamePath(normalized, exempt) {
  return normalized === exempt || normalized.endsWith(`/${exempt}`);
}

function isBlank(line) {
  return line.trim() === '';
}

function netBraceDepth(line) {
  const opens = (line.match(/\{/g) ?? []).length;
  const closes = (line.match(/\}/g) ?? []).length;
  return opens - closes;
}

// Counts the code lines a comment run "sits over": everything through the end of the
// brace-balanced block it opens, not just up to the first blank line -- a why-comment over
// a function with internal paragraph breaks gets the whole function body as its denominator,
// while a comment over a single statement (no braces) still counts as one line.
function countFollowingCodeLines(lines, start) {
  let depth = 0;
  let count = 0;
  let index = start;
  while (index < lines.length) {
    const line = lines[index];
    if (isBlank(line)) {
      if (depth === 0) break;
      index += 1;
      continue;
    }
    if (depth === 0 && COMMENT_LINE.test(line)) break;
    count += 1;
    depth = Math.max(0, depth + netBraceDepth(line));
    index += 1;
  }
  return { count, nextIndex: index };
}

/**
 * Decide whether `content` (the file at `filePath`, absolute or repo-relative) carries a
 * comment run of at least `config.minRunLines` lines that is `config.ratio` times the code
 * block it precedes. Returns `{ block: false }` or `{ block: true, reason }`.
 */
export function planCommentRatioGate(filePath, content, config) {
  const normalized = normalizeSlashes(filePath ?? '');
  if (!SCORED_EXTENSION.test(normalized)) return { block: false };
  if (config.exemptFiles.some((exempt) => isSamePath(normalized, normalizeSlashes(exempt)))) {
    return { block: false };
  }

  const lines = content.split('\n');
  let firstRunSeen = false;
  let cursor = 0;

  while (cursor < lines.length) {
    if (!COMMENT_LINE.test(lines[cursor])) {
      cursor += 1;
      continue;
    }

    const commentLineNumbers = [];
    let afterRun = cursor;
    while (
      afterRun < lines.length &&
      (COMMENT_LINE.test(lines[afterRun]) || isBlank(lines[afterRun]))
    ) {
      if (COMMENT_LINE.test(lines[afterRun])) commentLineNumbers.push(afterRun);
      afterRun += 1;
    }

    const { count: codeLineCount, nextIndex } = countFollowingCodeLines(lines, afterRun);

    const isExempt = !firstRunSeen;
    firstRunSeen = true;

    if (!isExempt && commentLineNumbers.length >= config.minRunLines) {
      const ratio = codeLineCount === 0 ? Infinity : commentLineNumbers.length / codeLineCount;
      if (ratio >= config.ratio) {
        const startLine = commentLineNumbers[0] + 1;
        const endLine = commentLineNumbers[commentLineNumbers.length - 1] + 1;
        return {
          block: true,
          reason:
            `${filePath}:${startLine}-${endLine}: ${commentLineNumbers.length} comment lines ` +
            `over ${codeLineCount} lines of code`,
        };
      }
    }

    cursor = nextIndex;
  }

  return { block: false };
}
