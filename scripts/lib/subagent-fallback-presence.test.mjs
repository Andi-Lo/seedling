import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Pi-host spec, stories 34–35: pi has no subagents, so a reference that delegates must still run.
const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const REFERENCE = '.claude/skills/seed/reference';

function read(name) {
  return readFileSync(path.join(repoRoot, REFERENCE, name), 'utf8');
}

for (const name of ['implement', 'review', 'spike', 'research', 'explore']) {
  test(`/seed ${name} delegates where the host has subagents and otherwise works inline, in sequence`, () => {
    const markdown = read(`${name}.md`);
    assert.match(markdown, /where the host has sub-?agents/i);
    assert.match(markdown, /(otherwise|has no sub-?agents)[^.]*inline, in sequence/i);
  });
}

test('/seed review runs its axes as two or three passes when the host has no sub-agents', () => {
  assert.match(read('review.md'), /three passes, or two when step 2 skips Architecture/);
});

test('/seed review puts each skeptic’s finding to the session itself when the host has no sub-agents', () => {
  assert.match(read('review.md'), /skeptic[^.]*no sub-agents/i);
});
