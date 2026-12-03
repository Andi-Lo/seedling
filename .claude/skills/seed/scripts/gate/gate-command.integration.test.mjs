/* eslint-disable */
// `seed.mjs gate` through the real entry point, in a scratch repository.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import {
  TICKET,
  cleanup,
  makeRepo,
  run,
  runExpectingFailure,
} from '../tracker/start/ritual-fixture.integration.test.mjs';

function withRepo(steps, body) {
  const repo = makeRepo();
  try {
    mkdirSync(path.join(repo, '.seed'), { recursive: true });
    writeFileSync(path.join(repo, '.seed', 'config.json'), JSON.stringify({ gate: { steps } }));
    return body(repo);
  } finally {
    cleanup(repo);
  }
}

const PASSING = { name: 'lint', command: 'node -e "process.exit(0)"' };

test('gate exits 0 and reports the pass when every step passes', () => {
  withRepo([PASSING], (repo) => {
    assert.match(run('gate', [], repo), /gate passed/);
  });
});

test('gate exits non-zero and prints the failing step name and its whole output', () => {
  const failing = {
    name: 'typecheck',
    command: `node -e "for (let i = 1; i <= 300; i++) console.log('error line ' + i); process.exit(1)"`,
  };
  withRepo([PASSING, failing], (repo) => {
    const output = runExpectingFailure('gate', [], repo);
    assert.match(output, /Quality gate step "typecheck" failed/);
    assert.match(output, /error line 1\n/);
    assert.match(output, /error line 300\n/);
  });
});

test('gate stops at the first failing step', () => {
  const steps = [
    { name: 'first', command: 'node -e "process.exit(1)"' },
    { name: 'second', command: 'node -e "process.exit(1)"' },
  ];
  withRepo(steps, (repo) => {
    const output = runExpectingFailure('gate', [], repo);
    assert.match(output, /step "first"/);
    assert.doesNotMatch(output, /step "second"/);
  });
});

test('gate skips a step that runs only at close, as the Stop hook does', () => {
  const closeOnly = { name: 'slow', command: 'node -e "process.exit(1)"', on: ['close'] };
  withRepo([PASSING, closeOnly], (repo) => {
    assert.match(run('gate', [], repo), /gate passed/);
  });
});

test('gate honours skipIfUnchanged: a second run on an unchanged tree skips the step', () => {
  const scratch = mkdtempSync(path.join(tmpdir(), 'seed-gate-count-'));
  const counter = path.join(scratch, 'runs.txt');
  writeFileSync(counter, '');
  try {
    const step = {
      name: 'counted',
      command: `node -e "require('fs').appendFileSync(process.argv[1], 'x')" "${counter.replaceAll('\\', '/')}"`,
      skipIfUnchanged: true,
    };
    withRepo([step], (repo) => {
      run('gate', [], repo);
      run('gate', [], repo);
    });
    assert.equal(readFileSync(counter, 'utf8'), 'x');
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
});

test('gate runs the built-in checks unless SEED_SKIP_BUILT_IN_GATE_STEPS is set', () => {
  withRepo([PASSING], (repo) => {
    writeFileSync(
      path.join(repo, TICKET),
      readFileSync(path.join(repo, TICKET), 'utf8').replace('ready-for-agent', 'bogus'),
    );
    assert.match(run('gate', [], repo), /gate passed/);
    const output = runExpectingFailure('gate', [], repo, { builtInGate: true });
    assert.match(output, /step "issue frontmatter"/);
  });
});
