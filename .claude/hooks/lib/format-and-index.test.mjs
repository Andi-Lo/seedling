import { test } from 'node:test';
import assert from 'node:assert/strict';
import { planFormatAndIndex, runBestEffortStep } from './format-and-index.mjs';

test('formats any file but only lints .ts/.mjs/.js', () => {
  assert.deepEqual(planFormatAndIndex('README.md'), {
    format: true,
    lint: false,
    regenIndex: false,
  });
  assert.deepEqual(planFormatAndIndex('scripts/build.mjs'), {
    format: true,
    lint: true,
    regenIndex: false,
  });
});

test('regenerates the index for a ticket file, forward or backslash', () => {
  assert.equal(planFormatAndIndex('.seed/issues/foo/issues/01-bar.md').regenIndex, true);
  assert.equal(
    planFormatAndIndex('I:\\workspace\\seedling\\.seed\\issues\\foo\\issues\\01-bar.md').regenIndex,
    true,
  );
});

test('does not regenerate the index for a spec file', () => {
  assert.equal(planFormatAndIndex('.seed/issues/foo/spec.md').regenIndex, false);
});

test('no-ops when no path given', () => {
  assert.deepEqual(planFormatAndIndex(undefined), {
    format: false,
    lint: false,
    regenIndex: false,
  });
});

test('runBestEffortStep reports missingTool when the module fails to load', async () => {
  const result = await runBestEffortStep(
    () => {
      throw new Error("Cannot find package 'prettier'");
    },
    () => assert.fail('run must not be called when loadModule fails'),
  );
  assert.deepEqual(result, { missingTool: true });
});

test('runBestEffortStep swallows a failure from run() once the module loaded', async () => {
  let ran = false;
  const result = await runBestEffortStep(
    () => ({ some: 'module' }),
    () => {
      ran = true;
      throw new Error('cannot parse this file');
    },
  );
  assert.deepEqual(result, { missingTool: false });
  assert.equal(ran, true);
});

test('runBestEffortStep reports success when both loadModule and run succeed', async () => {
  const result = await runBestEffortStep(
    () => ({ some: 'module' }),
    () => {},
  );
  assert.deepEqual(result, { missingTool: false });
});
