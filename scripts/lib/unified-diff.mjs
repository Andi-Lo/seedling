const CONTEXT_LINES = 3;

// Text ending in a trailing newline splits into an extra empty element; dropping it treats
// "a\nb\n" and "a\nb" as the same two lines, matching how every caller here reads a file's
// content rather than needing them to also agree on a final newline.
function splitLines(text) {
  if (text === '') return [];
  const lines = text.split('\n');
  if (lines[lines.length - 1] === '') lines.pop();
  return lines;
}

// Line-level LCS via the classic O(n*m) table, backtracked into a flat sequence of
// equal/delete/insert ops in document order. Small-file territory only (see ADR 0002 —
// no diff library, and this module's own header), so the quadratic table is the whole
// budget, not a shortcut taken under time pressure.
function diffLines(oldLines, newLines) {
  const n = oldLines.length;
  const m = newLines.length;
  const table = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      table[i][j] =
        oldLines[i] === newLines[j]
          ? table[i + 1][j + 1] + 1
          : Math.max(table[i + 1][j], table[i][j + 1]);
    }
  }

  const ops = [];
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (oldLines[i] === newLines[j]) {
      ops.push({ type: 'equal', oldPos: i, newPos: j, line: oldLines[i] });
      i++;
      j++;
    } else if (table[i + 1][j] >= table[i][j + 1]) {
      ops.push({ type: 'delete', oldPos: i, newPos: j, line: oldLines[i] });
      i++;
    } else {
      ops.push({ type: 'insert', oldPos: i, newPos: j, line: newLines[j] });
      j++;
    }
  }
  while (i < n) {
    ops.push({ type: 'delete', oldPos: i, newPos: j, line: oldLines[i] });
    i++;
  }
  while (j < m) {
    ops.push({ type: 'insert', oldPos: i, newPos: j, line: newLines[j] });
    j++;
  }
  return ops;
}

// Two nearby change runs merge into one hunk rather than each getting its own header when
// the untouched stretch between them is short enough that showing it as shared context costs
// less than a second `@@` line — the same trade-off standard unified-diff output makes.
function groupIntoHunks(ops) {
  const changeIndices = [];
  ops.forEach((op, index) => {
    if (op.type !== 'equal') changeIndices.push(index);
  });
  if (changeIndices.length === 0) return [];

  const ranges = [];
  let start = changeIndices[0];
  let end = changeIndices[0];
  for (let k = 1; k < changeIndices.length; k++) {
    const index = changeIndices[k];
    if (index - end - 1 <= CONTEXT_LINES * 2) {
      end = index;
    } else {
      ranges.push([start, end]);
      start = index;
      end = index;
    }
  }
  ranges.push([start, end]);

  return ranges.map(([changeStart, changeEnd]) => {
    const hunkStart = Math.max(0, changeStart - CONTEXT_LINES);
    const hunkEnd = Math.min(ops.length - 1, changeEnd + CONTEXT_LINES);
    return ops.slice(hunkStart, hunkEnd + 1);
  });
}

function formatHunk(hunkOps) {
  const oldStart = hunkOps[0].oldPos + 1;
  const newStart = hunkOps[0].newPos + 1;
  const oldCount = hunkOps.filter((op) => op.type !== 'insert').length;
  const newCount = hunkOps.filter((op) => op.type !== 'delete').length;

  const prefixFor = { equal: ' ', delete: '-', insert: '+' };
  const lines = hunkOps.map((op) => `${prefixFor[op.type]}${op.line}`);
  return [`@@ -${oldStart},${oldCount} +${newStart},${newCount} @@`, ...lines].join('\n');
}

/**
 * Pure unified-diff renderer over two whole-file strings — no filesystem access, no
 * knowledge of where either side came from. Returns `''` when `oldText` and `newText`
 * split into the same lines (nothing to show); otherwise a standard `---`/`+++`/`@@` unified
 * diff with `CONTEXT_LINES` lines of context around each change. Built on a plain LCS line
 * diff rather than a dependency, per ADR 0002 — every caller in this codebase works on files
 * small enough for the quadratic table to be a non-issue.
 */
export function unifiedDiff(oldText, newText, { oldLabel = 'old', newLabel = 'new' } = {}) {
  const ops = diffLines(splitLines(oldText), splitLines(newText));
  const hunks = groupIntoHunks(ops);
  if (hunks.length === 0) return '';

  return [`--- ${oldLabel}`, `+++ ${newLabel}`, ...hunks.map(formatHunk)].join('\n') + '\n';
}
