// Maintainer-side guard, not part of the shipped bundle: `/seed remember` step 3 is the one doc
// that states the memory content cap as a number, and `MAX_CONTENT_LENGTH` is the code's. The
// script's refusal and the memory harness doc both point at step 3 instead of restating it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MAX_CONTENT_LENGTH } from '../../.claude/skills/seed/scripts/memory/log/log-validation.mjs';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const REMEMBER = '.claude/skills/seed/reference/remember.md';
const STEP_3 = '## 3 — Phrase and assemble the entry';

function stepThree() {
  const markdown = readFileSync(path.join(repoRoot, REMEMBER), 'utf8');
  const start = markdown.indexOf(STEP_3);
  assert.notEqual(start, -1, `${REMEMBER} has no "${STEP_3}" section`);
  const rest = markdown.slice(start + STEP_3.length);
  const next = rest.search(/\n## /);
  return next === -1 ? rest : rest.slice(0, next);
}

test('/seed remember step 3 states the content cap the code enforces', () => {
  assert.match(
    stepThree(),
    new RegExp(`\\b${MAX_CONTENT_LENGTH} characters\\b`),
    `${REMEMBER} step 3 no longer states MAX_CONTENT_LENGTH (${MAX_CONTENT_LENGTH}) — update the ` +
      'sentence, or the constant, so both agree',
  );
});

test('the memory harness doc points at step 3 instead of restating the number', () => {
  const doc = readFileSync(path.join(repoRoot, '.claude/skills/seed/docs/memory.md'), 'utf8');
  assert.match(doc, /`MAX_CONTENT_LENGTH`.*step 3/s);
  assert.doesNotMatch(doc, new RegExp(`\\b${MAX_CONTENT_LENGTH} characters\\b`));
});
