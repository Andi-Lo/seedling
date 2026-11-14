/* eslint-disable */
// What seed-close refuses end to end, leaving the commit history as it was: a foreign claim
// beside unrelated work, machine cruft, unmet criteria, a closed ticket, a failing git step or
// gate step, and a missing note.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import {
  TICKET,
  cleanup,
  git,
  makeRepo,
  read,
  run,
  runExpectingFailure,
  subjects,
  ticketFile,
} from '../start/ritual-fixture.integration.test.mjs';

const NOW = '2026-08-27T00:00:00.000Z';

function writeForeignClaim(repo, ticket = '.seed/issues/demo/issues/99-other.md') {
  mkdirSync(path.join(repo, '.seed', '.local'), { recursive: true });
  writeFileSync(
    path.join(repo, '.seed', '.local', 'sessions.json'),
    JSON.stringify(
      { sessions: { 'other-session': { ticket, claimedAt: NOW, updatedAt: NOW } } },
      null,
      2,
    ) + '\n',
  );
}

test('seed-close refuses when a live foreign claim meets an unrelated modified file', () => {
  const repo = makeRepo();
  try {
    writeForeignClaim(repo);
    writeFileSync(path.join(repo, 'README.md'), 'changed\n');
    const output = runExpectingFailure('close', [TICKET, '-m', 'Do the thing'], repo);
    assert.match(output, /99-other\.md/);
    assert.match(output, /README\.md/);
    assert.match(read(repo, TICKET), /Status: ready-for-agent/);
    assert.deepEqual(subjects(repo), ['Initial']);
  } finally {
    cleanup(repo);
  }
});

test('seed-close refuses when a live foreign claim meets an unrelated untracked file', () => {
  const repo = makeRepo();
  try {
    writeForeignClaim(repo);
    writeFileSync(path.join(repo, 'new-file.mjs'), 'export const thing = 1;\n');
    const output = runExpectingFailure('close', [TICKET, '-m', 'Do the thing'], repo);
    assert.match(output, /new-file\.mjs/);
    assert.deepEqual(subjects(repo), ['Initial']);
  } finally {
    cleanup(repo);
  }
});

test('seed-close proceeds when a live foreign claim exists but nothing unrelated is dirty', () => {
  const repo = makeRepo();
  try {
    writeForeignClaim(repo);
    run('close', [TICKET, '-m', 'Do the thing'], repo);
    assert.match(read(repo, TICKET), /Status: done/);
    assert.deepEqual(subjects(repo), ['Do the thing', 'Initial']);
  } finally {
    cleanup(repo);
  }
});

test('seed-close refuses when known machine cruft sits untracked in the tree, no foreign claim needed', () => {
  const repo = makeRepo();
  try {
    writeFileSync(path.join(repo, 'debug.log'), '[crashpad] connection lost\n');
    writeFileSync(path.join(repo, 'src.mjs'), 'export const thing = 1;\n');
    const output = runExpectingFailure('close', [TICKET, '-m', 'Do the thing'], repo);
    assert.match(output, /debug\.log/);
    assert.doesNotMatch(output, /src\.mjs/);
    assert.match(read(repo, TICKET), /Status: ready-for-agent/);
    assert.deepEqual(subjects(repo), ['Initial']);
  } finally {
    cleanup(repo);
  }
});

test('seed-close proceeds when a deliberately tracked debug.log is merely modified (ticket 29)', () => {
  const repo = makeRepo();
  try {
    // A repo that already, on purpose, tracks a denylist-matching path — a fixture, a vendored
    // crashpad/ source tree — has made that call once; the guard shouldn't re-litigate it on
    // every close.
    writeFileSync(path.join(repo, 'debug.log'), 'fixture content\n');
    git(['add', 'debug.log'], repo);
    git(['commit', '-m', 'Track debug.log fixture on purpose'], repo);

    writeFileSync(path.join(repo, 'debug.log'), 'fixture content, updated by this ticket\n');
    run('close', [TICKET, '-m', 'Do the thing'], repo);

    assert.match(read(repo, TICKET), /Status: done/);
    const files = git(['show', '--name-only', '--format=', 'HEAD'], repo);
    assert.match(files, /debug\.log/);
  } finally {
    cleanup(repo);
  }
});

test("seed-close still commits a ticket's own new files once the cruft is gone", () => {
  const repo = makeRepo();
  try {
    writeFileSync(path.join(repo, 'debug.log'), '[crashpad] connection lost\n');
    writeFileSync(path.join(repo, 'src.mjs'), 'export const thing = 1;\n');
    runExpectingFailure('close', [TICKET, '-m', 'Do the thing'], repo);
    rmSync(path.join(repo, 'debug.log'));
    run('close', [TICKET, '-m', 'Do the thing'], repo);
    const files = git(['show', '--name-only', '--format=', 'HEAD'], repo);
    assert.match(files, /src\.mjs/);
    assert.doesNotMatch(files, /debug\.log/);
  } finally {
    cleanup(repo);
  }
});

test('seed-close --note-file is refused by the cruft guard before either commit', () => {
  const repo = makeRepo();
  try {
    writeFileSync(path.join(repo, 'debug.log'), '[crashpad] connection lost\n');
    const notePath = path.join(repo, 'note.md');
    writeFileSync(notePath, 'Verified on staging.\n');
    const output = runExpectingFailure(
      'close',
      [TICKET, '-m', 'Do the thing', '--note-file', notePath],
      repo,
    );
    assert.match(output, /debug\.log/);
    assert.deepEqual(subjects(repo), ['Initial']);
  } finally {
    cleanup(repo);
  }
});

test('seed-close --note-file is refused by the same foreign-claim guard, before either commit', () => {
  const repo = makeRepo();
  try {
    writeForeignClaim(repo);
    writeFileSync(path.join(repo, 'src.mjs'), 'export const thing = 1;\n');
    const notePath = path.join(repo, 'note.md');
    writeFileSync(notePath, 'Verified on staging.\n');
    const output = runExpectingFailure(
      'close',
      [TICKET, '-m', 'Do the thing', '--note-file', notePath],
      repo,
    );
    assert.match(output, /99-other\.md/);
    assert.match(output, /src\.mjs/);
    assert.deepEqual(subjects(repo), ['Initial']);
  } finally {
    cleanup(repo);
  }
});

test('seed-close refuses a terminal status while acceptance criteria are unmet, leaving the ticket untouched', () => {
  const repo = makeRepo(ticketFile({ checked: false }));
  try {
    const output = runExpectingFailure('close', [TICKET, '-m', 'Do the thing'], repo);
    assert.match(output, /0\/1 checked/);
    assert.match(read(repo, TICKET), /Status: ready-for-agent/);
    assert.deepEqual(subjects(repo), ['Initial']);
  } finally {
    cleanup(repo);
  }
});

test('seed-close allows wontfix with unmet acceptance criteria, matching the existing gate', () => {
  const repo = makeRepo(ticketFile({ checked: false }));
  try {
    run('close', [TICKET, '--status', 'wontfix', '-m', 'Abandon the thing'], repo);
    assert.match(read(repo, TICKET), /Status: wontfix/);
    assert.deepEqual(subjects(repo), ['Abandon the thing', 'Initial']);
  } finally {
    cleanup(repo);
  }
});

test('seed-close refuses a ticket that is already closed, pointing at a new ticket instead', () => {
  const repo = makeRepo();
  try {
    run('close', [TICKET, '-m', 'Do the thing'], repo);
    const output = runExpectingFailure('close', [TICKET, '-m', 'Again'], repo);
    assert.match(output, /already "done"/);
    assert.match(output, /seed:new-issue/);
    assert.deepEqual(subjects(repo), ['Do the thing', 'Initial']);
  } finally {
    cleanup(repo);
  }
});

test('seed-close failing in its git step tells the agent to record the failure as a Trackback', () => {
  const repo = makeRepo();
  try {
    const hooks = path.join(repo, '.git', 'test-hooks');
    mkdirSync(hooks);
    writeFileSync(path.join(hooks, 'pre-commit'), '#!/bin/sh\nexit 1\n', { mode: 0o755 });
    git(['config', 'core.hooksPath', hooks], repo);

    const output = runExpectingFailure('close', [TICKET, '-m', 'Do the thing'], repo);
    assert.match(output, /git failed during close/);
    assert.match(output, /add this failure to the ticket's `## Trackbacks` section/);
    assert.match(read(repo, TICKET), /Status: done/);
    assert.deepEqual(subjects(repo), ['Initial']);
  } finally {
    cleanup(repo);
  }
});

test('seed-close reports a --note-file that is missing or empty', () => {
  const repo = makeRepo();
  try {
    const missing = path.join(repo, 'nope.md');
    assert.match(
      runExpectingFailure('close', [TICKET, '--note-file', missing], repo),
      /no such file/,
    );
    const empty = path.join(repo, 'empty.md');
    writeFileSync(empty, '   \n');
    assert.match(runExpectingFailure('close', [TICKET, '--note-file', empty], repo), /is empty/);
    assert.match(read(repo, TICKET), /Status: ready-for-agent/);
  } finally {
    cleanup(repo);
  }
});

test('seed-close refuses to commit, and restores the Status, when a gate step fails', () => {
  const repo = makeRepo();
  try {
    writeFileSync(
      path.join(repo, '.seed', 'config.json'),
      JSON.stringify({
        gate: { steps: [{ name: 'always fails', command: 'node -e "process.exit(1)"' }] },
      }),
    );
    git(['add', '-A'], repo);
    git(['commit', '-m', 'Add a failing gate step'], repo);
    run('start', [TICKET], repo);
    const headBefore = git(['rev-parse', 'HEAD'], repo);

    const output = runExpectingFailure('close', [TICKET], repo);
    assert.match(output, /gate step "always fails" failed/);
    assert.equal(git(['rev-parse', 'HEAD'], repo), headBefore);
    assert.match(read(repo, TICKET), /^Status: claimed$/m);
  } finally {
    cleanup(repo);
  }
});

function configureFailingStep(repo, on) {
  writeFileSync(
    path.join(repo, '.seed', 'config.json'),
    JSON.stringify({
      gate: { steps: [{ name: 'always fails', command: 'node -e "process.exit(1)"', on }] },
    }),
  );
  git(['add', '-A'], repo);
  git(['commit', '-m', 'Add a failing gate step'], repo);
  run('start', [TICKET], repo);
}

test('seed-close runs a failing step that runs at close', () => {
  const repo = makeRepo();
  try {
    configureFailingStep(repo, ['close']);

    assert.match(runExpectingFailure('close', [TICKET], repo), /gate step "always fails" failed/);
    assert.match(read(repo, TICKET), /^Status: claimed$/m);
  } finally {
    cleanup(repo);
  }
});

test('seed-close skips a failing step that runs only at stop', () => {
  const repo = makeRepo();
  try {
    configureFailingStep(repo, ['stop']);

    run('close', [TICKET], repo);

    assert.match(read(repo, TICKET), /^Status: done$/m);
  } finally {
    cleanup(repo);
  }
});
