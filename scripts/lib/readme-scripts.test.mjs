// Maintainer-only: README.md never reaches a consumer's tree, so this sits in the manifest's
// exclude tier rather than shipping.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';

const repoRoot = path.resolve(import.meta.dirname, '..', '..');

// Opting a script out has to be written down; a silent omission is what this guards against.
const UNDOCUMENTED = [
  // Template commands, not scripts a maintainer ever runs directly in this repo: both are
  // hard-coded to resolve against node_modules/seedling (see dist-manifest.mjs's consumerScripts
  // comment), which only exists once seedling is installed as a dependency. `test:scripts:own`
  // ships renamed to a consumer's `test:scripts` key; `test:scripts:consumer` ships under its own
  // name (harness-hardening/48) -- both documented in docs/agents/quality-gate-hooks.md instead.
  'test:scripts:own',
  'test:scripts:consumer',
];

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
