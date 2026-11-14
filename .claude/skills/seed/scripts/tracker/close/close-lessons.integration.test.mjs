/* eslint-disable */
// seed-close end to end on the memory log: which Shown lessons reach the Lessons-shown trailer
// and which the close lists as still lacking a verdict.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import {
  SESSION,
  TICKET,
  cleanup,
  git,
  makeRepo,
  read,
  run,
  seedEntry,
  ticketFile,
} from '../start/ritual-fixture.integration.test.mjs';

// Turns memory on and records one lesson, returning its short id. Called before the claim, so the
// log is in the claim-time baseline.
function recordLesson(repo) {
  const entry = path.join(repo, 'entry.json');
  writeFileSync(
    entry,
    JSON.stringify({
      type: 'gotcha',
      feature: 'demo',
      content: 'When: closing. Do: read it. Check: it was read. Because: it costs a review.',
    }),
  );
  run('memory-state', ['active'], repo);
  return run('remember', ['--file', entry], repo)
    .match(/Appended gotcha (\S+)/)[1]
    .slice(0, 8);
}

function showLessonDuringClaim(repo) {
  const id8 = recordLesson(repo);
  run('start', [TICKET], repo);
  run('lesson', [id8], repo);
  return id8;
}

function appendToTicket(repo, line) {
  writeFileSync(path.join(repo, TICKET), `${read(repo, TICKET)}\n${line}\n`);
}

test('seed-close names the Shown lessons in a trailer and lists those without a verdict', () => {
  const repo = makeRepo();
  try {
    const id8 = showLessonDuringClaim(repo);
    const output = run('close', [TICKET, '-m', 'Do the thing'], repo);
    assert.match(
      output,
      /with no verdict line\. .*did not fit it needs nothing:\n {2}- \[gotcha [0-9a-f]{8}\] closing\./,
    );
    const body = git(['log', '-1', '--format=%B'], repo);
    assert.match(body, new RegExp(`Ticket: ${TICKET}\nLessons-shown: ${id8}\n`));
  } finally {
    cleanup(repo);
  }
});

test('seed-close lists nothing for a lesson with a verdict, and points a wrong one at /seed remember', () => {
  const repo = makeRepo();
  try {
    const id8 = showLessonDuringClaim(repo);
    appendToTicket(repo, `- Lesson ${id8} wrong: the step no longer applies.`);
    const output = run('close', [TICKET, '-m', 'Do the thing'], repo);
    assert.doesNotMatch(output, /with no verdict line/);
    assert.match(output, new RegExp(`Lesson ${id8} was found wrong: .*/seed remember`));
    assert.match(run('lessons', [], repo), /never applied, shown 1, wrong 1/);
  } finally {
    cleanup(repo);
  }
});

test('seed-close names a lesson this session opened before the claim', () => {
  const repo = makeRepo();
  try {
    const id8 = recordLesson(repo);
    run('lesson', [id8], repo);
    run('start', [TICKET], repo);
    run('close', [TICKET, '-m', 'Do the thing'], repo);
    const body = git(['log', '-1', '--format=%B'], repo);
    assert.match(body, new RegExp(`Ticket: ${TICKET}\nLessons-shown: ${id8}\n`));
  } finally {
    cleanup(repo);
  }
});

test('seed-close leaves out a lesson a compaction cleared before the claim', () => {
  const repo = makeRepo();
  try {
    const id8 = recordLesson(repo);
    run('lesson', [id8], repo);
    execFileSync('node', [seedEntry, 'hook', 'SessionStart'], {
      cwd: repo,
      input: JSON.stringify({
        session_id: SESSION,
        cwd: repo,
        hook_event_name: 'SessionStart',
        source: 'compact',
      }),
      env: {
        ...process.env,
        SEED_SESSION_ID: '',
        CLAUDE_CODE_SESSION_ID: SESSION,
        CLAUDE_PROJECT_DIR: repo,
      },
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    run('start', [TICKET], repo);
    run('close', [TICKET, '-m', 'Do the thing'], repo);
    assert.doesNotMatch(git(['log', '-1', '--format=%B'], repo), /Lessons-shown/);
  } finally {
    cleanup(repo);
  }
});

test('seed-close leaves out a lesson another session opened before the claim', () => {
  const repo = makeRepo();
  try {
    const id8 = recordLesson(repo);
    run('lesson', [id8], repo, { session: 'other-session' });
    run('start', [TICKET], repo);
    run('close', [TICKET, '-m', 'Do the thing'], repo);
    assert.doesNotMatch(git(['log', '-1', '--format=%B'], repo), /Lessons-shown/);
  } finally {
    cleanup(repo);
  }
});

test('a lesson opened before the first of two claims reaches the first close only', () => {
  const repo = makeRepo();
  try {
    const second = '.seed/issues/demo/issues/02-do-the-next-thing.md';
    writeFileSync(path.join(repo, second), ticketFile({ title: 'Do the next thing' }));
    git(['add', second], repo);
    git(['commit', '-m', 'Add the second ticket'], repo);
    const id8 = recordLesson(repo);
    run('lesson', [id8], repo);

    run('start', [TICKET], repo);
    run('close', [TICKET, '-m', 'Do the thing'], repo);
    assert.match(git(['log', '-1', '--format=%B'], repo), new RegExp(`Lessons-shown: ${id8}\n`));

    run('start', [second], repo);
    run('close', [second, '-m', 'Do the next thing'], repo);
    assert.doesNotMatch(git(['log', '-1', '--format=%B'], repo), /Lessons-shown/);
  } finally {
    cleanup(repo);
  }
});

test('seed-start leaves the Shown-lesson record untouched while memory is inactive', () => {
  const repo = makeRepo();
  try {
    run('lesson', [recordLesson(repo)], repo);
    run('memory-state', ['inactive'], repo);
    const before = read(repo, '.seed/.local/recall.json');
    run('start', [TICKET], repo);
    assert.equal(read(repo, '.seed/.local/recall.json'), before);
  } finally {
    cleanup(repo);
  }
});

test('seed-close adds no trailer once memory is inactive, whatever was shown before', () => {
  const repo = makeRepo();
  try {
    showLessonDuringClaim(repo);
    run('memory-state', ['inactive'], repo);
    const output = run('close', [TICKET, '-m', 'Do the thing'], repo);
    assert.doesNotMatch(output, /with no verdict line/);
    assert.doesNotMatch(git(['log', '-1', '--format=%B'], repo), /Lessons-shown/);
  } finally {
    cleanup(repo);
  }
});
