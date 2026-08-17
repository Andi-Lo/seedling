import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildGateFailureDecision } from './report-gate-failure.mjs';

test('wraps the failure text in a block decision', () => {
  const decision = buildGateFailureDecision('lint failed: 3 errors');
  assert.equal(decision.decision, 'block');
  assert.match(decision.reason, /Quality gate failed/);
  assert.match(decision.reason, /lint failed: 3 errors/);
});
