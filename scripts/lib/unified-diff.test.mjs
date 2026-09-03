// Maintainer-only: excluded from the shipped tier alongside dist-apply.mjs (see
// dist-manifest.mjs's MANIFEST.exclude) — this module lives with the apply machinery inside
// the installed package rather than in a consumer's own tree.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { unifiedDiff } from './unified-diff.mjs';

test('identical text produces no diff', () => {
  assert.equal(unifiedDiff('a\nb\nc\n', 'a\nb\nc\n'), '');
});

test('identical text with no trailing newline produces no diff', () => {
  assert.equal(unifiedDiff('a\nb\nc', 'a\nb\nc'), '');
});

test('an added line shows up as a plain "+" hunk line', () => {
  const diff = unifiedDiff('a\nb\nc\n', 'a\nb\nc\nd\n', {
    oldLabel: 'old.txt',
    newLabel: 'new.txt',
  });
  assert.match(diff, /^--- old\.txt\n\+\+\+ new\.txt\n/);
  assert.match(diff, /^\+d$/m);
  assert.doesNotMatch(diff, /^-(?!--)/m);
});

test('a removed line shows up as a plain "-" hunk line', () => {
  const diff = unifiedDiff('a\nb\nc\n', 'a\nc\n');
  assert.match(diff, /^-b$/m);
  assert.doesNotMatch(diff, /^\+(?!\+\+)/m);
});

test('a changed line shows up as a paired removal and addition', () => {
  const diff = unifiedDiff('a\nb\nc\n', 'a\nB\nc\n');
  assert.match(diff, /^-b$/m);
  assert.match(diff, /^\+B$/m);
});

test('hunk header reports the correct old/new line ranges', () => {
  const diff = unifiedDiff('1\n2\n3\n4\n5\n6\n7\n8\n', '1\n2\n3\nX\n5\n6\n7\n8\n');
  // Line 4 changes; with 3 lines of context on each side the hunk spans lines 1-7 on both
  // sides (old has 7 lines in the hunk, new has 7 lines in the hunk).
  assert.match(diff, /^@@ -1,7 \+1,7 @@$/m);
});

test('two changes far enough apart produce two separate hunks', () => {
  const oldText = Array.from({ length: 20 }, (_, i) => `line${i}`).join('\n') + '\n';
  const lines = oldText.split('\n');
  lines[0] = 'CHANGED-TOP';
  lines[18] = 'CHANGED-BOTTOM';
  const newText = lines.join('\n');

  const diff = unifiedDiff(oldText, newText);
  const headerCount = (diff.match(/^@@/gm) || []).length;
  assert.equal(headerCount, 2);
});

test('default labels are used when none are given', () => {
  const diff = unifiedDiff('a\n', 'b\n');
  assert.match(diff, /^--- old\n\+\+\+ new\n/);
});
