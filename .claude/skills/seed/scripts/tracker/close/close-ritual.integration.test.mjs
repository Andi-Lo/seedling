/* eslint-disable */
// The ritual's closing half end to end: what seed-close.mjs stages, withholds, refuses, and
// commits in a scratch repository, including the --note-file split and the foreign-claim and
// cruft guards. Kept apart from ritual.integration.test.mjs so neither file nears the per-file timeout.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { dirtyPaths } from '../git.mjs';
import {
  SESSION,
  TICKET,
  cleanup,
  git,
  makeRepo,
  read,
  run,
  runExpectingFailure,
  seedEntry,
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

test('seed-close withholds a path dirty before claim, stages what changed since, and reports the withheld path', () => {
  const repo = makeRepo();
  try {
    // Simulates the incident's shape: a claimless peer's in-progress file, already dirty when
    // this ticket claims.
    writeFileSync(path.join(repo, 'peer-draft.md'), 'a claimless peer, mid-draft\n');
    run('start', [TICKET], repo);
    writeFileSync(path.join(repo, 'src.mjs'), 'export const thing = 1;\n');
    const output = run('close', [TICKET, '-m', 'Do the thing'], repo);

    const files = git(['show', '--name-only', '--format=', 'HEAD'], repo).trim().split('\n');
    assert.ok(files.includes('src.mjs'));
    assert.ok(!files.includes('peer-draft.md'));
    assert.match(output, /withheld \(dirty before this ticket was claimed\)/);
    assert.match(output, /peer-draft\.md/);
    assert.deepEqual(dirtyPaths(repo), ['peer-draft.md']);
    assert.match(read(repo, 'peer-draft.md'), /claimless peer/);
  } finally {
    cleanup(repo);
  }
});

test('seed-close withholds a baseline path even when this ticket itself edits it', () => {
  const repo = makeRepo();
  try {
    writeFileSync(path.join(repo, 'shared.md'), 'peer draft\n');
    run('start', [TICKET], repo);
    writeFileSync(path.join(repo, 'shared.md'), 'edited by this ticket too\n');
    const output = run('close', [TICKET, '-m', 'Do the thing'], repo);

    const files = git(['show', '--name-only', '--format=', 'HEAD'], repo).trim().split('\n');
    assert.ok(!files.includes('shared.md'));
    assert.match(output, /withheld/);
    assert.match(output, /shared\.md/);
    assert.match(read(repo, 'shared.md'), /edited by this ticket too/);
  } finally {
    cleanup(repo);
  }
});

test('seed-close stages a file deleted during the ticket as a deletion, not as withheld', () => {
  const repo = makeRepo();
  try {
    writeFileSync(path.join(repo, 'obsolete.mjs'), 'export const gone = 1;\n');
    git(['add', 'obsolete.mjs'], repo);
    git(['commit', '-m', 'Add file to be removed'], repo);

    writeFileSync(path.join(repo, 'peer-draft.md'), 'a claimless peer, mid-draft\n');
    run('start', [TICKET], repo);
    rmSync(path.join(repo, 'obsolete.mjs'));
    const output = run('close', [TICKET, '-m', 'Do the thing'], repo);

    const files = git(['show', '--name-only', '--format=', 'HEAD'], repo).trim().split('\n');
    assert.ok(files.includes('obsolete.mjs'));
    assert.ok(!files.includes('peer-draft.md'));
    assert.equal(
      git(['show', '--diff-filter=D', '--name-only', '--format=', 'HEAD'], repo).trim(),
      'obsolete.mjs',
    );
    assert.match(output, /peer-draft\.md/);
  } finally {
    cleanup(repo);
  }
});

function commitFile(repo, name) {
  writeFileSync(path.join(repo, name), 'export const thing = 1;\n');
  git(['add', name], repo);
  git(['commit', '-m', `Add ${name}`], repo);
}

test('seed-close commits a rename that git mv already staged', () => {
  const repo = makeRepo();
  try {
    commitFile(repo, 'old-name.mjs');
    run('start', [TICKET], repo);
    git(['mv', 'old-name.mjs', 'new-name.mjs'], repo);
    run('close', [TICKET, '-m', 'Do the thing'], repo);

    const files = git(['show', '--no-renames', '--name-only', '--format=', 'HEAD'], repo)
      .trim()
      .split('\n');
    assert.ok(files.includes('old-name.mjs'));
    assert.ok(files.includes('new-name.mjs'));
    assert.deepEqual(dirtyPaths(repo), []);
  } finally {
    cleanup(repo);
  }
});

test('seed-close commits a deletion that git rm already staged', () => {
  const repo = makeRepo();
  try {
    commitFile(repo, 'obsolete.mjs');
    run('start', [TICKET], repo);
    git(['rm', '-q', 'obsolete.mjs'], repo);
    run('close', [TICKET, '-m', 'Do the thing'], repo);

    assert.equal(
      git(['show', '--diff-filter=D', '--name-only', '--format=', 'HEAD'], repo).trim(),
      'obsolete.mjs',
    );
  } finally {
    cleanup(repo);
  }
});

test('seed-close commits both the ticket file and spec.md when the feature directory is brand new at claim time (harness-hardening/42)', () => {
  const repo = makeRepo();
  try {
    // Mirrors `seed:new-issue` scaffolding a feature's first ticket: spec.md and the ticket file
    // land together, untracked, before seed:start ever runs — so git already reports the whole
    // directory as dirty (collapsed to one `?? dir/` line without --untracked-files=all) at
    // claim time.
    const feature = 'brand-new-feature';
    const ticket = `.seed/issues/${feature}/issues/01-do-it.md`;
    const specPath = `.seed/issues/${feature}/spec.md`;
    mkdirSync(path.join(repo, '.seed', 'issues', feature, 'issues'), { recursive: true });
    writeFileSync(path.join(repo, specPath), '# Brand new feature\n');
    writeFileSync(path.join(repo, ticket), ticketFile());

    run('start', [ticket], repo);
    writeFileSync(path.join(repo, 'README.md'), 'seed\nedited\n');
    const output = run('close', [ticket, '-m', 'Do it'], repo);

    assert.doesNotMatch(output, /withheld/);
    const files = git(['show', '--name-only', '--format=', 'HEAD'], repo).trim().split('\n');
    assert.ok(files.includes(ticket));
    assert.ok(files.includes(specPath));
    assert.equal(git(['status', '--porcelain'], repo).trim(), '');
  } finally {
    cleanup(repo);
  }
});

test('two tickets in one tree can each claim, work, and close in either order, without absorbing each other or a pre-claim peer', () => {
  for (const order of [
    ['a', 'b'],
    ['b', 'a'],
  ]) {
    const repo = makeRepo();
    try {
      mkdirSync(path.join(repo, '.seed', 'issues', 'demo', 'issues'), { recursive: true });
      const secondTicket = '.seed/issues/demo/issues/02-second-ticket.md';
      writeFileSync(path.join(repo, secondTicket), ticketFile());
      git(['add', '-A'], repo);
      git(['commit', '-m', 'Add second ticket'], repo);

      writeFileSync(path.join(repo, 'peer-draft.md'), 'a claimless peer, mid-draft\n');

      const tickets = { a: TICKET, b: secondTicket };
      const workFiles = { a: 'a.mjs', b: 'b.mjs' };

      for (const who of order) {
        run('start', [tickets[who]], repo, { session: `session-${who}` });
        writeFileSync(path.join(repo, workFiles[who]), `export const ${who} = 1;\n`);
        run('close', [tickets[who], '-m', `${who} work`], repo, {
          session: `session-${who}`,
        });
      }

      const history = git(['log', '--name-only', '--format='], repo);
      assert.doesNotMatch(history, /peer-draft\.md/);
      assert.match(history, /a\.mjs/);
      assert.match(history, /b\.mjs/);
      assert.match(read(repo, 'peer-draft.md'), /claimless peer/);
    } finally {
      cleanup(repo);
    }
  }
});

test('with a clean tree at claim time, seed-close behaves exactly as before: same commit contents, no withheld line', () => {
  const repo = makeRepo();
  try {
    run('start', [TICKET], repo);
    writeFileSync(path.join(repo, 'src.mjs'), 'export const thing = 1;\n');
    const output = run('close', [TICKET, '-m', 'Do the thing'], repo);

    assert.doesNotMatch(output, /withheld/);
    const files = git(['show', '--name-only', '--format=', 'HEAD'], repo).trim().split('\n');
    assert.deepEqual(files.sort(), [TICKET, 'src.mjs'].sort());
  } finally {
    cleanup(repo);
  }
});

test('seed-close bundles work and the ticket into one commit with a Ticket trailer, never staging INDEX.md', () => {
  const repo = makeRepo();
  try {
    run('start', [TICKET], repo);
    writeFileSync(path.join(repo, 'src.mjs'), 'export const thing = 1;\n');
    run('close', [TICKET, '-m', 'Do the thing'], repo);

    assert.match(read(repo, TICKET), /Status: done/);
    assert.deepEqual(subjects(repo), ['Do the thing', 'Initial']);

    const files = git(['show', '--name-only', '--format=', 'HEAD'], repo);
    assert.match(files, /src\.mjs/);
    assert.match(files, /01-do-the-thing\.md/);
    assert.doesNotMatch(files, /INDEX\.md/);
    assert.match(git(['log', '-1', '--format=%B'], repo), new RegExp(`Ticket: ${TICKET}`));
    assert.doesNotMatch(files, /\.sessions\.json/);
  } finally {
    cleanup(repo);
  }
});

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

test('seed-close keeps local state out of the commit', () => {
  const repo = makeRepo();
  try {
    run('start', [TICKET], repo);
    run('close', [TICKET, '-m', 'Do the thing'], repo);
    assert.doesNotMatch(git(['show', '--name-only', '--format=', 'HEAD'], repo), /\.seed\/\.local/);
  } finally {
    cleanup(repo);
  }
});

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

test('seed-close reports the paths it committed when only the ticket bookkeeping changed', () => {
  const repo = makeRepo();
  try {
    const output = run('close', [TICKET, '-m', 'Do the thing'], repo);
    const files = git(['show', '--name-only', '--format=', 'HEAD'], repo).trim().split('\n');
    for (const filePath of files) assert.ok(output.includes(filePath), `missing ${filePath}`);
    assert.match(output, /commit: Do the thing/);
  } finally {
    cleanup(repo);
  }
});

test('seed-close reports the paths it committed when it also swept in other work', () => {
  const repo = makeRepo();
  try {
    writeFileSync(path.join(repo, 'src.mjs'), 'export const thing = 1;\n');
    const output = run('close', [TICKET, '-m', 'Do the thing'], repo);
    const files = git(['show', '--name-only', '--format=', 'HEAD'], repo).trim().split('\n');
    assert.equal(files.length, 2); // ticket, src.mjs — never INDEX.md
    for (const filePath of files) assert.ok(output.includes(filePath), `missing ${filePath}`);
  } finally {
    cleanup(repo);
  }
});

test('seed-close --note-file reports the paths of both commits, attributed to the right one', () => {
  const repo = makeRepo();
  try {
    writeFileSync(path.join(repo, 'src.mjs'), 'export const thing = 1;\n');
    const notePath = path.join(repo, 'note.md');
    writeFileSync(notePath, 'Verified on staging.\n');
    const output = run('close', [TICKET, '-m', 'Do the thing', '--note-file', notePath], repo);

    const lines = output.trim().split('\n');
    const workIndex = lines.findIndex((line) => line.includes('commit: Do the thing'));
    const closureIndex = lines.findIndex((line) =>
      line.includes('commit: Close ticket 01: Do the thing'),
    );
    assert.ok(workIndex >= 0 && closureIndex > workIndex);
    assert.ok(lines.slice(workIndex + 1, closureIndex).some((line) => line.includes('src.mjs')));
    assert.ok(lines.slice(closureIndex + 1).some((line) => line.includes('01-do-the-thing.md')));
    assert.ok(!lines.slice(workIndex + 1, closureIndex).some((line) => line.includes('note.md')));
  } finally {
    cleanup(repo);
  }
});

test('seed-close --note-file withholds a pre-claim path from the work commit the same as the plain path does', () => {
  const repo = makeRepo();
  try {
    writeFileSync(path.join(repo, 'peer-draft.md'), 'a claimless peer, mid-draft\n');
    run('start', [TICKET], repo);
    writeFileSync(path.join(repo, 'src.mjs'), 'export const thing = 1;\n');
    const notePath = path.join(repo, 'note.md');
    writeFileSync(notePath, 'Verified on staging.\n');
    const output = run('close', [TICKET, '-m', 'Do the thing', '--note-file', notePath], repo);

    const workFiles = git(['show', '--name-only', '--format=', 'HEAD~1'], repo);
    assert.match(workFiles, /src\.mjs/);
    assert.doesNotMatch(workFiles, /peer-draft\.md/);
    assert.match(output, /withheld \(dirty before this ticket was claimed\)/);
    assert.match(output, /peer-draft\.md/);
    assert.match(read(repo, 'peer-draft.md'), /claimless peer/);
  } finally {
    cleanup(repo);
  }
});

test('seed-close falls back to the ticket Title as the commit subject', () => {
  const repo = makeRepo();
  try {
    run('close', [TICKET], repo);
    assert.equal(subjects(repo)[0], 'Do the thing');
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

test('seed-close --note-file records the note on the ticket and splits the closing commit', () => {
  const repo = makeRepo();
  try {
    writeFileSync(path.join(repo, 'src.mjs'), 'export const thing = 1;\n');
    const notePath = path.join(repo, 'note.md');
    writeFileSync(notePath, 'Verified on staging.\n');
    run('close', [TICKET, '-m', 'Do the thing', '--note-file', notePath], repo);

    assert.match(read(repo, TICKET), /## Comments\n\nVerified on staging\.\n/);
    assert.deepEqual(subjects(repo), ['Close ticket 01: Do the thing', 'Do the thing', 'Initial']);

    const closureMessage = git(['log', '-1', '--format=%B', 'HEAD'], repo);
    assert.match(closureMessage, /Verified on staging\./);
    assert.match(closureMessage, new RegExp(`Ticket: ${TICKET}`));

    const closureFiles = git(['show', '--name-only', '--format=', 'HEAD'], repo);
    assert.match(closureFiles, /01-do-the-thing\.md/);
    assert.doesNotMatch(closureFiles, /INDEX\.md/);
    assert.doesNotMatch(closureFiles, /src\.mjs/);

    assert.match(
      git(['log', '-1', '--format=%B', 'HEAD~1'], repo),
      new RegExp(`Ticket: ${TICKET}`),
    );
    const implementationFiles = git(['show', '--name-only', '--format=', 'HEAD~1'], repo);
    assert.match(implementationFiles, /src\.mjs/);
    assert.doesNotMatch(implementationFiles, /01-do-the-thing\.md/);
  } finally {
    cleanup(repo);
  }
});

test('seed-close --note-file commits the closure alone when there is no implementation work left', () => {
  const repo = makeRepo();
  try {
    const notePath = path.join(repo, 'note.md');
    writeFileSync(notePath, 'Landed in an earlier commit.\n');
    run('close', [TICKET, '--note-file', notePath], repo);
    assert.deepEqual(subjects(repo), ['Close ticket 01: Do the thing', 'Initial']);
    // The note file is scaffolding for the command, not repo content.
    assert.doesNotMatch(git(['log', '--name-only', '--format='], repo), /note\.md/);
  } finally {
    cleanup(repo);
  }
});

// The regression this flag exists for: a note is normally several paragraphs, and passing that as
// a command-line value lost everything after the first newline once `npm run` forwarded it.
test('seed-close --note-file keeps every paragraph of a multi-paragraph note', () => {
  const repo = makeRepo();
  try {
    const notePath = path.join(repo, 'note.md');
    writeFileSync(notePath, 'First paragraph.\n\nSecond paragraph.\n\nThird paragraph.\n');
    run('close', [TICKET, '-m', 'Do the thing', '--note-file', notePath], repo);

    const ticket = read(repo, TICKET);
    const body = git(['log', '-1', '--format=%B', 'HEAD'], repo);
    for (const paragraph of ['First paragraph.', 'Second paragraph.', 'Third paragraph.']) {
      assert.match(ticket, new RegExp(paragraph), `ticket lost: ${paragraph}`);
      assert.match(body, new RegExp(paragraph), `commit body lost: ${paragraph}`);
    }
  } finally {
    cleanup(repo);
  }
});

// A note written outside the repo needs no staging exclusion, and naming an outside path to
// `git add` is fatal — on Windows that includes a note on another drive, where path.relative
// returns an absolute path rather than one starting with "..".
test('seed-close accepts a --note-file kept outside the repository', () => {
  const repo = makeRepo();
  const noteDir = realpathSync.native(mkdtempSync(path.join(tmpdir(), 'seed-note-')));
  try {
    const notePath = path.join(noteDir, 'note.md');
    writeFileSync(notePath, 'Recorded from outside the working tree.\n');
    run('close', [TICKET, '-m', 'Do the thing', '--note-file', notePath], repo);
    assert.match(read(repo, TICKET), /Recorded from outside the working tree\./);
    assert.deepEqual(subjects(repo), ['Close ticket 01: Do the thing', 'Initial']);
  } finally {
    cleanup(repo);
    rmSync(noteDir, { recursive: true, force: true });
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
