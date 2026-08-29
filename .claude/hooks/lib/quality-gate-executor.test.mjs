import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { resolveGateCwd, makeExecuteStep } from './quality-gate-executor.mjs';

test('resolveGateCwd anchors to CLAUDE_PROJECT_DIR when the hook env sets it', () => {
  assert.equal(resolveGateCwd({ CLAUDE_PROJECT_DIR: 'I:\\repo' }), 'I:\\repo');
});

test('resolveGateCwd falls back to process.cwd() for a manual, non-hook invocation', () => {
  assert.equal(resolveGateCwd({}), process.cwd());
});

test('makeExecuteStep pins the step to the given root even when the caller process cwd has drifted', () => {
  const repoRoot = process.cwd();
  const nestedDir = path.join(repoRoot, '.claude', 'hooks');
  process.chdir(nestedDir);
  try {
    const executeStep = makeExecuteStep(repoRoot);
    const result = executeStep({
      name: 'probe',
      command: 'node -e "process.stdout.write(process.cwd()); process.exit(1)"',
    });
    assert.equal(result.ok, false);
    assert.equal(result.output.trim(), repoRoot);
  } finally {
    process.chdir(repoRoot);
  }
});

test('makeExecuteStep reports ok on a passing command', () => {
  const executeStep = makeExecuteStep(process.cwd());
  const result = executeStep({ name: 'probe', command: 'node -e "process.exit(0)"' });
  assert.equal(result.ok, true);
});
