import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// A host without subagents runs the workflow too (pi-host spec, stories 34–35): each reference that
// delegates says to delegate where the host can and otherwise to do the work inline, in sequence.
const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const REFERENCE = '.claude/skills/seed/reference';

function read(name) {
  return readFileSync(path.join(repoRoot, REFERENCE, name), 'utf8');
}

for (const name of ['implement', 'review', 'spike', 'research', 'explore']) {
  test(`/seed ${name} delegates where the host has subagents and otherwise works inline, in sequence`, () => {
    const markdown = read(`${name}.md`);
    assert.match(markdown, /where the host has subagents/i);
    assert.match(markdown, /(otherwise|has no subagents)[^.]*inline, in sequence/i);
  });
}

test('/seed review runs its four axes as sequential passes when the host has no subagents', () => {
  const markdown = read('review.md');
  assert.match(markdown, /four sequential passes/);
  assert.match(markdown, /skeptic/i);
});
