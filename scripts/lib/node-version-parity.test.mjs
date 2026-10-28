// Maintainer-side guard. `scripts/lib/setup.mjs` and the Seed bundle's session-start hook each
// carry their own copy of "does this Node version satisfy this .nvmrc requirement", because the
// bundle never imports from outside itself. This test fails the moment the two disagree.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { meetsRequiredNodeVersion as setupCheck } from './setup.mjs';
import { meetsRequiredNodeVersion as sessionStartCheck } from '../../.claude/skills/seed/scripts/hooks/session/session-start.mjs';

const CASES = [
  ['v22.1.0', '22'],
  ['v22.1.0', '22.9.0'],
  ['v23.0.0', '22'],
  ['v20.11.0', '22'],
  ['v18.0.0', '22'],
  ['v22.0.0', '22'],
];

test('both bundles agree on every Node-version case', () => {
  for (const [current, required] of CASES) {
    assert.equal(
      setupCheck(current, required),
      sessionStartCheck(current, required),
      `disagreement on meetsRequiredNodeVersion(${current}, ${required}) — the two copies have drifted`,
    );
  }
});
