/* eslint-disable */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { runGate } from './run-gate.mjs';

test('a gate.steps that is not an array fails the gate as a consumer config error', () => {
  const root = mkdtempSync(path.join(os.tmpdir(), 'seed-gate-'));
  try {
    mkdirSync(path.join(root, '.seed'));
    writeFileSync(
      path.join(root, '.seed', 'config.json'),
      JSON.stringify({ gate: { steps: { name: 'tests', command: 'npm test' } } }),
    );
    const result = runGate(root, { executeStep: () => ({ ok: true }) });
    assert.equal(result.ok, false);
    assert.equal(result.stepName, 'consumer config');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
