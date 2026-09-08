import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { planFormatAndIndex, runBestEffortStep } from './format-and-index.mjs';

// Real CLI wrapper, real prettier -- the property acceptance criterion 3 of
// .seed/issues/apply-ownership/issues/04-harness-paths-are-formatter-ignored-by-default.md
// guards (a harness-class file's bytes survive an edit unformatted) lives in the wrapper's own
// `formatFile`, not in the pure `planFormatAndIndex` above, so it can only be proven by actually
// running it -- same reasoning as regen-index-after-merge.test.mjs's end-to-end spawn.
const hookCliPath = path.resolve(import.meta.dirname, '..', 'format-and-index.mjs');

function runHook(repo, filePath) {
  return JSON.parse(
    execFileSync('node', [hookCliPath], {
      cwd: repo,
      input: JSON.stringify({ tool_input: { file_path: filePath } }),
      encoding: 'utf8',
    }),
  );
}

test('leaves a file the .prettierignore covers byte-for-byte unformatted', () => {
  const repo = mkdtempSync(path.join(os.tmpdir(), 'format-hook-ignored-'));
  try {
    mkdirSync(path.join(repo, 'scripts', 'lib'), { recursive: true });
    const target = path.join(repo, 'scripts', 'lib', 'harness-file.mjs');
    const unformatted = 'const x=1;\n';
    writeFileSync(target, unformatted);
    writeFileSync(path.join(repo, '.prettierignore'), 'scripts/lib/harness-file.mjs\n');

    assert.deepEqual(runHook(repo, target), {});
    assert.equal(readFileSync(target, 'utf8'), unformatted);
  } finally {
    rmSync(repo, { recursive: true, force: true });
  }
});

test('still formats a file the .prettierignore does not cover', () => {
  const repo = mkdtempSync(path.join(os.tmpdir(), 'format-hook-covered-'));
  try {
    mkdirSync(path.join(repo, 'scripts', 'lib'), { recursive: true });
    const target = path.join(repo, 'scripts', 'lib', 'own-file.mjs');
    writeFileSync(target, 'const x=1;\n');
    writeFileSync(path.join(repo, '.prettierignore'), 'scripts/lib/some-other-file.mjs\n');

    assert.deepEqual(runHook(repo, target), {});
    assert.equal(readFileSync(target, 'utf8'), 'const x = 1;\n');
  } finally {
    rmSync(repo, { recursive: true, force: true });
  }
});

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
