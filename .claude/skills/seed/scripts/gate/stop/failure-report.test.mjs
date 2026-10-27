/* eslint-disable */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildForeignClaimWarning, buildGateFailureDecision } from './failure-report.mjs';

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

test('a timed-out step gets a reason naming the timeout, not the generic failure wording', () => {
  const decision = buildGateFailureDecision('test:scripts', '', {
    timedOut: true,
    timeoutMs: 150_000,
  });
  assert.equal(decision.decision, 'block');
  assert.match(decision.reason, /"test:scripts"/);
  assert.match(decision.reason, /150000ms/);
  assert.match(decision.reason, /timeout/i);
  assert.doesNotMatch(decision.reason, /failed - fix before finishing/);
});

test('buildForeignClaimWarning reports the failing step and the ticket holding the tree, and does not block', () => {
  const warning = buildForeignClaimWarning('lint', 'a.md');
  assert.equal(warning.decision, undefined);
  assert.match(warning.systemMessage, /"lint"/);
  assert.match(warning.systemMessage, /a\.md/);
});
