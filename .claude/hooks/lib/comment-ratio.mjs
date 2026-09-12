// Seedling's, overwritten on every apply -- local edits are lost. Project changes go to CLAUDE.md.
// PostToolUse Write|Edit: block a comment run that is disproportionate to the code it precedes.
// Pure decision function — see .claude/hooks/comment-ratio-gate.mjs for the stdin/stdout CLI wrapper.
import { normalizeSlashes } from './paths.mjs';

const COMMENT_LINE = /^\s*(\/\/|\/\*|\*)/;
const SCORED_EXTENSION = /\.(mjs|js)$/;

function isBlank(line) {
  return line.trim() === '';
}

export function planCommentRatioGate(filePath, content, config) {
  const normalized = normalizeSlashes(filePath ?? '');
  if (!SCORED_EXTENSION.test(normalized)) return { block: false };
  if (config.exemptFiles.some((exempt) => normalizeSlashes(exempt) === normalized)) {
    return { block: false };
  }

  const lines = content.split('\n');
  let firstRunSeen = false;
  let i = 0;

  while (i < lines.length) {
    if (!COMMENT_LINE.test(lines[i])) {
      i += 1;
      continue;
    }

    const commentLineNumbers = [];
    let j = i;
    while (j < lines.length && (COMMENT_LINE.test(lines[j]) || isBlank(lines[j]))) {
      if (COMMENT_LINE.test(lines[j])) commentLineNumbers.push(j);
      j += 1;
    }

    let codeLineCount = 0;
    let k = j;
    while (k < lines.length && !isBlank(lines[k])) {
      codeLineCount += 1;
      k += 1;
    }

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
            `over ${codeLineCount} lines of code — see .claude/skills/code-comments/SKILL.md`,
        };
      }
    }

    i = k;
  }

  return { block: false };
}
