// Seedling's own .seed/config.json against the test tiers: the Stop hook pays for lint and the
// fast tier, and the close adds the integration tier.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { runGate } from '../../.claude/skills/seed/scripts/gate/run-gate.mjs';

const repoRoot = path.resolve(import.meta.dirname, '..', '..');

function stepsRunAt(moment, failing = null) {
  const ran = [];
  const result = runGate(repoRoot, {
    moment,
    executeStep: (step) => {
      ran.push(step.name);
      return step.name === failing ? { ok: false, output: 'failed' } : { ok: true };
    },
  });
  return { ran, result };
}

test('the Stop hook runs lint and the fast tier, never the integration tier', () => {
  const { ran } = stepsRunAt('stop');
  assert.ok(ran.includes('lint'));
  assert.ok(ran.includes('test:scripts:fast'));
  assert.ok(!ran.includes('test:scripts:integration'));
});

test('the close runs lint and both tiers', () => {
  const { ran } = stepsRunAt('close');
  assert.deepEqual(
    ran.filter((name) => name === 'lint' || name.startsWith('test:scripts')),
    ['lint', 'test:scripts:fast', 'test:scripts:integration'],
  );
});

test('the Stop hook and the close both check the bundle seedling authors', () => {
  for (const moment of ['stop', 'close']) {
    assert.ok(stepsRunAt(moment).ran.includes('bundle contract'), moment);
  }
});

test('the close refuses when either tier fails', () => {
  for (const tier of ['test:scripts:fast', 'test:scripts:integration']) {
    const { result } = stepsRunAt('close', tier);
    assert.equal(result.ok, false, tier);
    assert.equal(result.stepName, tier);
  }
});
