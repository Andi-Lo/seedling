// Maintainer-side guard: bin/seedling.mjs's broken-import guard names a README heading by a
// hand-typed quote (see ticket 28 — it drifted from "Updating" to the real "Updating later").
// README.md's own headings are prose a maintainer can retitle freely; nothing else keeps the
// quote honest.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';

const repoRoot = path.resolve(import.meta.dirname, '..', '..');

test('the broken-import guard quotes an actual README heading, verbatim', () => {
  const bin = readFileSync(path.join(repoRoot, 'bin', 'seedling.mjs'), 'utf8');
  const readme = readFileSync(path.join(repoRoot, 'README.md'), 'utf8');

  const match = bin.match(/see "([^"]+)" in the seedling README/);
  assert.ok(match, 'bin/seedling.mjs no longer quotes a README heading the way this test expects');

  const escaped = match[1].replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  assert.match(
    readme,
    new RegExp(`^#{1,6} ${escaped}$`, 'm'),
    `no README.md heading matches the quoted "${match[1]}"`,
  );
});
