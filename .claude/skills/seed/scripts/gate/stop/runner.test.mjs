/* eslint-disable */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runGateSteps } from './runner.mjs';

test('stops at the first failing step and reports only its output', () => {
  const calls = [];
  const executeStep = (step) => {
    calls.push(step.name);
    if (step.name === 'b') return { ok: false, output: 'boom from b' };
    return { ok: true };
  };
  const steps = [
    { name: 'a', command: 'a' },
    { name: 'b', command: 'b' },
    { name: 'c', command: 'c' },
  ];

  const result = runGateSteps(steps, executeStep);

  assert.deepEqual(calls, ['a', 'b']);
  assert.equal(result.ok, false);
  assert.equal(result.stepName, 'b');
  assert.equal(result.output, 'boom from b');
});

test('reports ok once every step passes', () => {
  const result = runGateSteps([{ name: 'a', command: 'a' }], () => ({ ok: true }));
  assert.equal(result.ok, true);
});

test("passes through a timed-out step's timedOut/timeoutMs alongside its stepName", () => {
  const steps = [{ name: 'slow', command: 'slow' }];
  const result = runGateSteps(steps, () => ({
    ok: false,
    timedOut: true,
    timeoutMs: 150_000,
    output: '',
  }));

  assert.equal(result.stepName, 'slow');
  assert.equal(result.timedOut, true);
  assert.equal(result.timeoutMs, 150_000);
});
