/* eslint-disable */
// PostToolUse Write|Edit: block a comment run that is disproportionate to the code it precedes.
// Pure decision function; `hooks/registry.mjs` runs it.
import { normalizeSlashes } from '../../tracker/tracker.mjs';

const COMMENT_LINE = /^\s*(\/\/|\/\*|\*)/;
const SCORED_EXTENSION = /\.(mjs|js|ts|tsx|mts|cts)$/;
const JSX_EXTENSION = /\.tsx$/;
const JSX_COMMENT_OPEN = /^\s*\{\s*\/\*/;

// A JSX comment `{/* ... */}` is expression syntax among the markup, never a comment above code:
// its lines form no run, and a one-line element after one is not the code under an essay.
function commentLineFlags(lines, isJsx) {
  const flags = lines.map((line) => COMMENT_LINE.test(line));
  if (!isJsx) return flags;
  let inJsxComment = false;
  lines.forEach((line, index) => {
    if (JSX_COMMENT_OPEN.test(line)) inJsxComment = true;
    if (!inJsxComment) return;
    flags[index] = false;
    if (line.includes('*/')) inJsxComment = false;
  });
  return flags;
}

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
function countFollowingCodeLines(lines, isComment, start) {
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
    if (depth === 0 && isComment[index]) break;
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
  const isComment = commentLineFlags(lines, JSX_EXTENSION.test(normalized));
  let firstRunSeen = false;
  let cursor = 0;

  while (cursor < lines.length) {
    if (!isComment[cursor]) {
      cursor += 1;
      continue;
    }

    const commentLineNumbers = [];
    let afterRun = cursor;
    while (afterRun < lines.length && (isComment[afterRun] || isBlank(lines[afterRun]))) {
      if (isComment[afterRun]) commentLineNumbers.push(afterRun);
      afterRun += 1;
    }

    const { count: codeLineCount, nextIndex } = countFollowingCodeLines(lines, isComment, afterRun);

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
