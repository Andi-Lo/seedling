import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GATE_STEPS } from './quality-gate-steps.mjs';

test('is a non-empty ordered list of named steps', () => {
  assert.ok(Array.isArray(GATE_STEPS));
  assert.ok(GATE_STEPS.length > 0);
  for (const step of GATE_STEPS) {
    assert.equal(typeof step.name, 'string');
    assert.ok(step.name.length > 0);
    assert.equal(typeof step.command, 'string');
    assert.ok(step.command.length > 0);
  }
});

test('lint runs first so a lint failure is reported before any typecheck/test step runs', () => {
  assert.equal(GATE_STEPS[0].name, 'lint');
});

test('step names are unique', () => {
  const names = GATE_STEPS.map((step) => step.name);
  assert.equal(new Set(names).size, names.length);
});
