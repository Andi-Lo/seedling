// Maintainer-side guard, not part of either shipped bundle. `scripts/lib/setup.mjs` and
// `.claude/hooks/lib/session-start.mjs` each carry their own copy of "does this Node version
// satisfy this .nvmrc requirement", deliberately — they ship as separately copyable bundles
// (see session-start.mjs's header comment, mirroring the same rationale ticket-path-parity.test.mjs
// documents for paths.mjs vs. seed-tracker.mjs). This test is what makes that duplication safe:
// it lives in seedling's own source tree, where both bundles are present, and fails the moment
// the two disagree.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { meetsRequiredNodeVersion as setupCheck } from './setup.mjs';
import { meetsRequiredNodeVersion as sessionStartCheck } from '../../.claude/hooks/lib/session-start.mjs';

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
