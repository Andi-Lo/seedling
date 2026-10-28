/* eslint-disable */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { planBashNoiseTrim } from './bash-noise-trim.mjs';

test('trims a noisy, unpiped npm test command', () => {
  const plan = planBashNoiseTrim('npm test');
  assert.equal(plan.trim, true);
  assert.equal(plan.updatedCommand, 'npm test 2>&1 | tail -n 150');
});

test('trims npm run build, vitest, jest, and tsc', () => {
  for (const command of ['npm run build', 'vitest', 'jest', 'tsc --noEmit']) {
    assert.equal(planBashNoiseTrim(command).trim, true, command);
  }
});

test('does not trim a command that already has a pipe', () => {
  assert.equal(planBashNoiseTrim('npm test | cat').trim, false);
});

test('does not trim a quiet command', () => {
  assert.equal(planBashNoiseTrim('git status').trim, false);
});

test('no-ops when no command given', () => {
  assert.equal(planBashNoiseTrim(undefined).trim, false);
});
