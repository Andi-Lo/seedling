// Maintainer-side guard, not part of any shipped bundle — README.md is seedling's own front door
// and never reaches a consumer's tree. The "Available scripts" table is an inventory of every npm
// script, and inventories drift silently: it has now missed a newly added script twice, once when
// `seed:ui` landed and again when the start/close ritual added two more. Same footgun the dist
// manifest had, closed the same way — a failing test rather than a convention asking for care.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';

const repoRoot = path.resolve(import.meta.dirname, '..', '..');

// Scripts that deliberately stay out of the table. Keeping this list here rather than allowing a
// silent omission means skipping one is a visible decision someone had to write down.
const UNDOCUMENTED = [];

test('every npm script appears in the README script table', () => {
  const { scripts } = JSON.parse(readFileSync(path.join(repoRoot, 'package.json'), 'utf8'));
  const readme = readFileSync(path.join(repoRoot, 'README.md'), 'utf8');

  const missing = Object.keys(scripts)
    .filter((name) => !UNDOCUMENTED.includes(name))
    .filter((name) => !readme.includes(`npm run ${name}`));

  assert.deepEqual(
    missing,
    [],
    `README.md's script table is missing: ${missing.join(', ')}. Add a row for each, or list it ` +
      'in UNDOCUMENTED here with a reason.',
  );
});

test('the opt-out list names only scripts that actually exist', () => {
  const { scripts } = JSON.parse(readFileSync(path.join(repoRoot, 'package.json'), 'utf8'));
  const stale = UNDOCUMENTED.filter((name) => !(name in scripts));
  assert.deepEqual(
    stale,
    [],
    `UNDOCUMENTED names scripts that no longer exist: ${stale.join(', ')}`,
  );
});
