/* eslint-disable */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildGateDecision } from './decision.mjs';

test('an ok result passes with no decision', () => {
  const decision = buildGateDecision({
    result: { ok: true },
    sessionId: 's1',
    store: { sessions: {} },
  });
  assert.deepEqual(decision, {});
});

test('a failure with no live foreign claim blocks with the failing step and its output', () => {
  const decision = buildGateDecision({
    result: { ok: false, stepName: 'lint', output: 'boom' },
    sessionId: 's1',
    store: { sessions: {} },
  });
  assert.equal(decision.decision, 'block');
  assert.match(decision.reason, /"lint"/);
  assert.match(decision.reason, /boom/);
});

test("the caller's own live claim is not foreign, so the gate still blocks", () => {
  const decision = buildGateDecision({
    result: { ok: false, stepName: 'lint', output: 'boom' },
    sessionId: 's1',
    store: { sessions: { s1: { ticket: 'a.md', claimedAt: 'now' } } },
  });
  assert.equal(decision.decision, 'block');
});

test('a failure with a live foreign claim warns and names the ticket instead of blocking', () => {
  const decision = buildGateDecision({
    result: { ok: false, stepName: 'lint', output: 'boom' },
    sessionId: 's1',
    store: { sessions: { s2: { ticket: 'a.md', claimedAt: 'now' } } },
  });
  assert.equal(decision.decision, undefined);
  assert.match(decision.systemMessage, /a\.md/);
});

test('a timed-out step blocks with a reason distinguishable from an ordinary failure', () => {
  const decision = buildGateDecision({
    result: {
      ok: false,
      stepName: 'test:scripts',
      output: '',
      timedOut: true,
      timeoutMs: 150_000,
    },
    sessionId: 's1',
    store: { sessions: {} },
  });
  assert.equal(decision.decision, 'block');
  assert.match(decision.reason, /timed out|timeout/i);
  assert.doesNotMatch(decision.reason, /failed - fix before finishing/);
});
