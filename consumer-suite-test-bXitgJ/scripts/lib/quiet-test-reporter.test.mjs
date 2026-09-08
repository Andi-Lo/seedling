// Exercises the reporter the same way it actually runs: as a real `--test-reporter=<url>`
// child process. node:test's own run() refuses to execute files recursively from inside a
// file node --test is already running, so a fixture has to be a genuine subprocess, not an
// in-process call -- this also verifies the reporter works through the real CLI wiring
// test:scripts uses, not just its exported function in isolation.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const reporterUrl = pathToFileURL(
  path.resolve(path.dirname(fileURLToPath(import.meta.url)), 'quiet-test-reporter.mjs'),
).href;

function runFixture(fixtureSource) {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'quiet-test-reporter-test-'));
  const file = path.join(dir, 'fixture.test.mjs');
  writeFileSync(file, fixtureSource);
  try {
    // This test file is itself a node --test child (NODE_TEST_CONTEXT=child-v8), and that
    // marker inherits into a spawned grandchild by default, making its own --test run
    // report over the internal parent/child protocol instead of stdout -- strip it so the
    // fixture run behaves like a normal, independent `node --test` invocation.
    const env = { ...process.env };
    delete env.NODE_TEST_CONTEXT;
    const result = spawnSync(process.execPath, ['--test', `--test-reporter=${reporterUrl}`, file], {
      encoding: 'utf8',
      env,
    });
    return result.stdout;
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test('prints nothing for a passing test, only the final summary line', () => {
  const output = runFixture(`
    import { test } from 'node:test';
    import assert from 'node:assert/strict';
    test('a', () => assert.ok(true));
    test('b', () => assert.ok(true));
  `);

  assert.equal(output.trim(), 'PASS  2/2 tests passed');
});

test('prints one block naming a failing test and a FAIL summary line with correct counts', () => {
  const output = runFixture(`
    import { test } from 'node:test';
    import assert from 'node:assert/strict';
    test('a', () => assert.ok(true));
    test('b', () => assert.equal(1, 2, 'one is not two'));
  `);

  assert.match(output, /✖ .*fixture\.test\.mjs > b\n/);
  assert.match(output, /one is not two/);
  assert.match(output, /FAIL {2}1\/2 tests passed, 1 failed$/m);
});

test('never double-reports the implicit per-file wrapper alongside its failing subtest', () => {
  const output = runFixture(`
    import { test } from 'node:test';
    import assert from 'node:assert/strict';
    test('only', () => assert.ok(false, 'nope'));
  `);

  assert.equal((output.match(/✖/g) ?? []).length, 1);
  assert.match(output, /FAIL {2}0\/1 tests passed, 1 failed$/m);
});
