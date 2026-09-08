import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildForeignClaimWarning, buildGateFailureDecision } from './report-gate-failure.mjs';

test('wraps the failing step name and its own output in a block decision', () => {
  const decision = buildGateFailureDecision('lint', 'lint failed: 3 errors');
  assert.equal(decision.decision, 'block');
  assert.match(decision.reason, /Quality gate step "lint" failed/);
  assert.match(decision.reason, /lint failed: 3 errors/);
});

test('does not include other steps in the reason', () => {
  const decision = buildGateFailureDecision('web tests', 'expected 2, got 3');
  assert.doesNotMatch(decision.reason, /lint/);
});

test('buildForeignClaimWarning reports the failing step and the ticket holding the tree, and does not block', () => {
  const warning = buildForeignClaimWarning('lint', 'a.md');
  assert.equal(warning.decision, undefined);
  assert.match(warning.systemMessage, /"lint"/);
  assert.match(warning.systemMessage, /a\.md/);
});
