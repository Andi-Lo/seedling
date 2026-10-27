// The ritual as a Batch drives it (ADR 0012): one session claiming, closing, and claiming the
// next ticket, with the one-claim-at-a-time refusal and the Built section required at close.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import {
  SESSION,
  TICKET,
  cleanup,
  git,
  makeRepo,
  read,
  run,
  runExpectingFailure,
  subjects,
  ticketFile,
} from './seed-ritual-fixture.mjs';

const SECOND_TICKET = '.seed/issues/demo/issues/02-the-next-thing.md';

function addSecondTicket(repo) {
  writeFileSync(path.join(repo, SECOND_TICKET), ticketFile({ title: 'The next thing' }));
  git(['add', '-A'], repo);
  git(['commit', '-m', 'Add second ticket'], repo);
}

function boundTicket(repo, session = SESSION) {
  return JSON.parse(read(repo, '.seed/.sessions.json')).sessions[session].ticket;
}

test('seed-start refuses a second claim while the bound ticket is open, naming it and changing nothing', () => {
  const repo = makeRepo();
  try {
    addSecondTicket(repo);
    run('seed-start.mjs', [TICKET], repo);

    const output = runExpectingFailure('seed-start.mjs', [SECOND_TICKET], repo);
    assert.match(output, new RegExp(TICKET));
    assert.match(output, /seed:close/);
    assert.match(read(repo, SECOND_TICKET), /Status: ready-for-agent/);
    assert.equal(boundTicket(repo), TICKET);
  } finally {
    cleanup(repo);
  }
});

test('seed-start re-claims the bound ticket itself as a re-bind, not a second claim', () => {
  const repo = makeRepo();
  try {
    run('seed-start.mjs', [TICKET], repo);
    const output = run('seed-start.mjs', [TICKET], repo);
    assert.match(output, /Claimed demo #01/);
    assert.equal(boundTicket(repo), TICKET);
  } finally {
    cleanup(repo);
  }
});

test('another session holding an open claim does not count as this session’s claim', () => {
  const repo = makeRepo();
  try {
    addSecondTicket(repo);
    run('seed-start.mjs', [TICKET], repo, { session: 'other-session' });
    run('seed-start.mjs', [SECOND_TICKET], repo);
    assert.equal(boundTicket(repo), SECOND_TICKET);
  } finally {
    cleanup(repo);
  }
});

test('start, close, and start-the-next run in one session, each close committing only its own work', () => {
  const repo = makeRepo();
  try {
    addSecondTicket(repo);

    run('seed-start.mjs', [TICKET], repo);
    writeFileSync(path.join(repo, 'first.mjs'), 'export const first = 1;\n');
    run('seed-close.mjs', [TICKET], repo);

    run('seed-start.mjs', [SECOND_TICKET], repo);
    assert.equal(boundTicket(repo), SECOND_TICKET);
    writeFileSync(path.join(repo, 'second.mjs'), 'export const second = 2;\n');
    run('seed-close.mjs', [SECOND_TICKET], repo);

    assert.deepEqual(subjects(repo).slice(0, 2), ['The next thing', 'Do the thing']);
    const filesOf = (ref) =>
      git(['show', '--name-only', '--format=', ref], repo).trim().split('\n').sort();
    assert.deepEqual(filesOf('HEAD~1'), ['first.mjs', TICKET].sort());
    assert.deepEqual(filesOf('HEAD'), ['second.mjs', SECOND_TICKET].sort());
    assert.match(read(repo, TICKET), /Status: done/);
    assert.match(read(repo, SECOND_TICKET), /Status: done/);
  } finally {
    cleanup(repo);
  }
});

test('seed-close refuses done on a ticket without a Built section, leaving it untouched', () => {
  const repo = makeRepo(ticketFile({ built: false }));
  try {
    run('seed-start.mjs', [TICKET], repo);
    const output = runExpectingFailure('seed-close.mjs', [TICKET], repo);
    assert.match(output, /## Built/);
    assert.doesNotMatch(output, /acceptance criteria are unmet/);
    assert.match(read(repo, TICKET), /Status: claimed/);
    assert.deepEqual(subjects(repo), ['Initial']);
  } finally {
    cleanup(repo);
  }
});

test('seed-close treats an empty Built section the same as a missing one', () => {
  const repo = makeRepo(ticketFile({ built: false }) + '\n## Built\n\n## Comments\n\nNone.\n');
  try {
    assert.match(runExpectingFailure('seed-close.mjs', [TICKET], repo), /## Built/);
  } finally {
    cleanup(repo);
  }
});

test('seed-close lets wontfix, superseded, and resolved close without a Built section', () => {
  for (const status of ['wontfix', 'superseded', 'resolved']) {
    const repo = makeRepo(ticketFile({ built: false }));
    try {
      run('seed-close.mjs', [TICKET, '--status', status], repo);
      assert.match(read(repo, TICKET), new RegExp(`Status: ${status}`));
    } finally {
      cleanup(repo);
    }
  }
});

test('seed:new-issue --blocks adds a prerequisite mid-Batch, which start-the-next then claims', () => {
  const repo = makeRepo();
  try {
    addSecondTicket(repo);
    writeFileSync(
      path.join(repo, '.seed', 'issues', 'demo', 'spec.md'),
      '---\nState: effort\n---\n',
    );
    git(['add', '-A'], repo);
    git(['commit', '-m', 'Add spec'], repo);

    run('seed-start.mjs', [TICKET], repo);
    const created = run(
      'seed-new-issue.mjs',
      ['demo', 'A late prerequisite', '--status', 'ready-for-agent', '--blocks', '02'],
      repo,
    );
    const prerequisite = '.seed/issues/demo/issues/03-a-late-prerequisite.md';
    assert.match(created, /03-a-late-prerequisite\.md/);
    assert.match(read(repo, SECOND_TICKET), /^Blocked by: 03$/m);
    assert.equal(boundTicket(repo), TICKET);

    run('seed-close.mjs', [TICKET], repo);
    assert.deepEqual(
      git(['show', '--name-only', '--format=', 'HEAD'], repo).trim().split('\n').sort(),
      [TICKET, SECOND_TICKET, prerequisite].sort(),
    );

    run('seed-start.mjs', [prerequisite], repo);
    assert.equal(boundTicket(repo), prerequisite);
  } finally {
    cleanup(repo);
  }
});

test('seed-close prints the structural check’s warnings and still closes', () => {
  const repo = makeRepo();
  try {
    git(['checkout', '-b', 'feature'], repo);
    run('seed-start.mjs', [TICKET], repo);
    for (let i = 1; i <= 8; i++) {
      mkdirSync(path.join(repo, 'src', 'lib'), { recursive: true });
      writeFileSync(path.join(repo, 'src', 'lib', `file-${i}.mjs`), `export const n = ${i};\n`);
    }
    const output = run('seed-close.mjs', [TICKET], repo);
    assert.match(output, /Closed demo #01/);
    assert.match(
      output,
      /structure warning: src\/lib holds 8 files added on this branch \(limit 7\)/,
    );
    assert.match(output, /structure warning: src\/ is a new top-level folder/);
    assert.match(read(repo, TICKET), /Status: done/);
  } finally {
    cleanup(repo);
  }
});

test('seed-close reports a clean structure in one line', () => {
  const repo = makeRepo();
  try {
    git(['checkout', '-b', 'feature'], repo);
    run('seed-start.mjs', [TICKET], repo);
    writeFileSync(path.join(repo, 'src.mjs'), 'export const thing = 1;\n');
    assert.match(run('seed-close.mjs', [TICKET], repo), /structure: no structural warnings/);
  } finally {
    cleanup(repo);
  }
});
