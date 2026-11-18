/* eslint-disable */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { SKIP_BUILT_IN_STEPS_ENV, builtInSteps, runGate } from './run-gate.mjs';

function withConfig(config, body) {
  const root = mkdtempSync(path.join(os.tmpdir(), 'seed-gate-'));
  try {
    mkdirSync(path.join(root, '.seed'));
    writeFileSync(path.join(root, '.seed', 'config.json'), JSON.stringify(config));
    return body(root);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

test('a gate.steps that is not an array fails the gate as a consumer config error', () => {
  withConfig({ gate: { steps: { name: 'tests', command: 'npm test' } } }, (root) => {
    const result = runGate(root, { executeStep: () => ({ ok: true }) });
    assert.equal(result.ok, false);
    assert.equal(result.stepName, 'consumer config');
  });
});

function stepsRunAt(moment, steps) {
  return withConfig({ gate: { steps } }, (root) => {
    const handed = [];
    const result = runGate(root, {
      moment,
      executeStep: (step) => {
        handed.push(step.name);
        return { ok: true };
      },
    });
    assert.equal(result.ok, true);
    return handed.filter((name) => steps.some((step) => step.name === name));
  });
}

const GATE_STEPS = [
  { name: 'slow', command: 'x', on: ['close'] },
  { name: 'quick', command: 'x', on: ['stop'] },
  { name: 'always', command: 'x' },
  { name: 'both', command: 'x', on: ['stop', 'close'] },
];

test('a step with an on list runs only at the moments it names', () => {
  assert.deepEqual(stepsRunAt('stop', GATE_STEPS), ['quick', 'always', 'both']);
  assert.deepEqual(stepsRunAt('close', GATE_STEPS), ['slow', 'always', 'both']);
});

test('a consumer gate runs only the issue frontmatter and memory log checks at stop and close', () => {
  for (const moment of ['stop', 'close']) {
    withConfig({ gate: { steps: [] } }, (root) => {
      const handed = [];
      runGate(root, {
        moment,
        executeStep: (step) => {
          handed.push(step.command);
          return { ok: true };
        },
      });
      assert.equal(handed.length, 2, moment);
      assert.match(handed[0], / validate$/);
      assert.match(handed[1], / validate-memory$/);
    });
  }
});

test('every step runs when the caller names no moment', () => {
  assert.deepEqual(stepsRunAt(undefined, GATE_STEPS), ['slow', 'quick', 'always', 'both']);
});

function stepsHanded(env) {
  return withConfig({ gate: { steps: [{ name: 'always', command: 'x' }] } }, (root) => {
    const handed = [];
    runGate(root, { env, executeStep: (step) => handed.push(step.name) && { ok: true } });
    return handed;
  });
}

test('the built-in checks run ahead of the consumer steps', () => {
  assert.deepEqual(stepsHanded({}), [...builtInSteps().map((step) => step.name), 'always']);
});

test('SKIP_BUILT_IN_STEPS_ENV set to 1 leaves only the consumer steps', () => {
  assert.deepEqual(stepsHanded({ [SKIP_BUILT_IN_STEPS_ENV]: '1' }), ['always']);
  assert.equal(stepsHanded({ [SKIP_BUILT_IN_STEPS_ENV]: '0' }).length, builtInSteps().length + 1);
});

test('an on list with an unknown or no moment fails the gate as a consumer config error naming the step', () => {
  for (const on of [['nightly'], [], 'close']) {
    for (const moment of ['stop', 'close']) {
      withConfig({ gate: { steps: [{ name: 'slow', command: 'x', on }] } }, (root) => {
        const result = runGate(root, { moment, executeStep: () => ({ ok: true }) });
        assert.equal(result.ok, false);
        assert.equal(result.stepName, 'consumer config');
        assert.match(result.output, /"slow"/);
      });
    }
  }
});
