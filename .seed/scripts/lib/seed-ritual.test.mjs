// End-to-end tests for the start/close ritual: seed-start.mjs, seed-close.mjs, and the Stop-gate
// glue in seed-session-hook.mjs. They share one fixture — a throwaway git repo with a `.seed/`
// tree — because the ritual is only meaningful against a real repo (it commits), so the three
// scripts are tested together rather than each rebuilding the same repo.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import {
  closureCommitSubject,
  cruftPaths,
  cruftRefusal,
  foreignClaimRefusal,
  parseCloseArgs,
  planCloseGuard,
  terminalStatusRefusal,
} from './seed-close.mjs';
import { buildCommitMessage, untrackedPaths } from './seed-git.mjs';
import { resolveTicket } from './seed-ticket.mjs';

const scriptsDir = path.resolve(import.meta.dirname, '..');
const SESSION = 'test-session-id';
const TICKET = '.seed/issues/demo/issues/01-do-the-thing.md';
const NOW = '2026-08-27T00:00:00.000Z';

function git(args, cwd) {
  return execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
}

function ticketFile({ status = 'ready-for-agent', checked = true } = {}) {
  const box = checked ? '- [x]' : '- [ ]';
  return (
    `---\nTitle: Do the thing\nStatus: ${status}\nBlocked by: none\n---\n\n` +
    `## What to build\n\nA thing.\n\n## Acceptance criteria\n\n${box} the thing is done\n`
  );
}

// `gitignoreStore: true` mirrors a real seedling checkout, where `.gitignore` covers the session
// store. That is not incidental: `git add`'s exclude pathspec behaves differently for a path the
// repo ignores, so a fixture without the ignore rule silently skips the case every real close hits.
function makeRepo(ticketContent = ticketFile(), { gitignoreStore = true } = {}) {
  const repo = realpathSync.native(mkdtempSync(path.join(tmpdir(), 'seed-ritual-')));
  git(['init', '-b', 'main'], repo);
  git(['config', 'user.email', 'test@example.com'], repo);
  git(['config', 'user.name', 'Test'], repo);
  git(['config', 'commit.gpgsign', 'false'], repo);

  mkdirSync(path.join(repo, '.seed', 'issues', 'demo', 'issues'), { recursive: true });
  writeFileSync(path.join(repo, TICKET), ticketContent);
  writeFileSync(path.join(repo, 'README.md'), 'seed\n');
  if (gitignoreStore) writeFileSync(path.join(repo, '.gitignore'), '/.seed/.sessions.json\n');
  git(['add', '-A'], repo);
  git(['commit', '-m', 'Initial'], repo);
  return repo;
}

function run(script, args, repo, { session = SESSION } = {}) {
  return execFileSync('node', [path.join(scriptsDir, script), ...args], {
    cwd: repo,
    encoding: 'utf8',
    env: { ...process.env, CLAUDE_CODE_SESSION_ID: session },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
}

function runExpectingFailure(script, args, repo) {
  try {
    run(script, args, repo);
    assert.fail(`expected ${script} to exit non-zero`);
  } catch (error) {
    return `${error.stdout ?? ''}${error.stderr ?? ''}`;
  }
}

function runHook(repo, payload) {
  return JSON.parse(
    execFileSync('node', [path.join(scriptsDir, 'seed-session-hook.mjs')], {
      cwd: repo,
      input: JSON.stringify({ cwd: repo, ...payload }),
      encoding: 'utf8',
      stdio: ['pipe', 'pipe', 'pipe'],
    }),
  );
}

function read(repo, relative) {
  return readFileSync(path.join(repo, relative), 'utf8');
}

function writeForeignClaim(repo, ticket = '.seed/issues/demo/issues/99-other.md') {
  writeFileSync(
    path.join(repo, '.seed', '.sessions.json'),
    JSON.stringify(
      { sessions: { 'other-session': { ticket, claimedAt: NOW, updatedAt: NOW } } },
      null,
      2,
    ) + '\n',
  );
}

function subjects(repo) {
  return git(['log', '--format=%s'], repo).trim().split('\n');
}

function cleanup(repo) {
  rmSync(repo, { recursive: true, force: true });
}

test('parseCloseArgs defaults to Status: done and the flag-free ticket path', () => {
  assert.deepEqual(parseCloseArgs([TICKET]), {
    ticketPath: TICKET,
    status: 'done',
    message: undefined,
    noteFile: undefined,
    errors: [],
  });
});

test('parseCloseArgs reads --status, --message, and --note-file', () => {
  const parsed = parseCloseArgs([
    TICKET,
    '--status',
    'wontfix',
    '-m',
    'Subject',
    '--note-file',
    'note.md',
  ]);
  assert.equal(parsed.status, 'wontfix');
  assert.equal(parsed.message, 'Subject');
  assert.equal(parsed.noteFile, 'note.md');
  assert.deepEqual(parsed.errors, []);
});

test('parseCloseArgs rejects the old --note flag, explaining the truncation it caused', () => {
  const parsed = parseCloseArgs([TICKET, '--note', 'some text']);
  assert.match(parsed.errors.join(), /--note is gone/);
  assert.match(parsed.errors.join(), /truncates/);
  assert.match(parsed.errors.join(), /--note-file/);
  // The consumed value must not be mistaken for a second ticket path on top of the real error.
  assert.doesNotMatch(parsed.errors.join(), /expected one ticket path/);
});

test('terminalStatusRefusal refuses every terminal status and allows the rest', () => {
  for (const status of ['done', 'resolved', 'wontfix', 'superseded']) {
    const refusal = terminalStatusRefusal({ ticket: TICKET, status });
    assert.match(refusal, new RegExp(`already "${status}"`));
    assert.match(refusal, /seed:new-issue/);
  }
  for (const status of ['claimed', 'ready-for-agent', 'needs-triage']) {
    assert.equal(terminalStatusRefusal({ ticket: TICKET, status }), null);
  }
});

test('parseCloseArgs rejects a missing path, an extra path, and a non-terminal status', () => {
  assert.match(parseCloseArgs([]).errors.join(), /missing <ticket-path>/);
  assert.match(parseCloseArgs([TICKET, 'other.md']).errors.join(), /expected one ticket path/);
  assert.match(parseCloseArgs([TICKET, '--status', 'claimed']).errors.join(), /terminal status/);
});

test('buildCommitMessage puts the Ticket trailer last, after an optional body', () => {
  assert.equal(
    buildCommitMessage({ subject: 'Do the thing', ticket: TICKET }),
    `Do the thing\n\nTicket: ${TICKET}\n`,
  );
  assert.equal(
    buildCommitMessage({ subject: 'Do the thing', body: 'Verified later.', ticket: TICKET }),
    `Do the thing\n\nVerified later.\n\nTicket: ${TICKET}\n`,
  );
});

test('closureCommitSubject names the ticket number and title', () => {
  assert.equal(
    closureCommitSubject({ number: '04', title: 'Add the ritual' }),
    'Close ticket 04: Add the ritual',
  );
});

test('planCloseGuard proceeds with no foreign claim, regardless of dirty paths', () => {
  const guard = planCloseGuard({
    foreignTicket: null,
    dirtyPaths: ['src.mjs', TICKET],
    excludedPaths: [TICKET],
  });
  assert.deepEqual(guard, { refuse: false });
});

test('planCloseGuard proceeds when a foreign claim exists but only excluded paths are dirty', () => {
  const guard = planCloseGuard({
    foreignTicket: 'other.md',
    dirtyPaths: [TICKET, '.seed/issues/INDEX.md'],
    excludedPaths: [TICKET, '.seed/issues/INDEX.md'],
  });
  assert.deepEqual(guard, { refuse: false });
});

test('planCloseGuard refuses when a foreign claim exists and an unrelated path is dirty', () => {
  const guard = planCloseGuard({
    foreignTicket: 'other.md',
    dirtyPaths: [TICKET, 'src.mjs'],
    excludedPaths: [TICKET],
  });
  assert.deepEqual(guard, { refuse: true, unrelated: ['src.mjs'] });
});

test('cruftPaths picks known machine droppings out of dirty paths, case-insensitively, leaving work alone', () => {
  const dirty = [
    'debug.log',
    '.seed/issues/demo/issues/Debug.LOG',
    'some/dir/.DS_Store',
    'AppData/Crashpad/settings.dat',
    'src.mjs',
    'docs/notes.md',
  ];
  assert.deepEqual(cruftPaths(dirty), [
    'debug.log',
    '.seed/issues/demo/issues/Debug.LOG',
    'some/dir/.DS_Store',
    'AppData/Crashpad/settings.dat',
  ]);
});

test('cruftPaths never flags a file that merely contains a cruft name', () => {
  assert.deepEqual(cruftPaths(['lib/debug-logger.mjs', 'crashpad-parser.mjs']), []);
});

test('cruftRefusal names the ticket, the cruft paths, and the resolution', () => {
  const message = cruftRefusal({ ticket: TICKET, cruft: ['debug.log'] });
  assert.match(message, /debug\.log/);
  assert.match(message, /\.gitignore/);
});

test('untrackedPaths reports only files git has never been told to track (ticket 29)', () => {
  const repo = makeRepo();
  try {
    writeFileSync(path.join(repo, 'tracked.txt'), 'v1\n');
    git(['add', 'tracked.txt'], repo);
    git(['commit', '-m', 'Add tracked.txt'], repo);

    writeFileSync(path.join(repo, 'tracked.txt'), 'v2\n'); // modified, still tracked
    writeFileSync(path.join(repo, 'staged-new.txt'), 'staged\n');
    git(['add', 'staged-new.txt'], repo); // staged addition — tracked as of the index now
    writeFileSync(path.join(repo, 'loose.txt'), 'loose\n'); // never told to git add — untracked

    assert.deepEqual(untrackedPaths(repo), ['loose.txt']);
  } finally {
    cleanup(repo);
  }
});

test('foreignClaimRefusal names the foreign ticket and the unrelated paths', () => {
  const message = foreignClaimRefusal({
    ticket: TICKET,
    foreignTicket: 'other.md',
    unrelated: ['src.mjs'],
  });
  assert.match(message, /other\.md/);
  assert.match(message, /src\.mjs/);
});

test('resolveTicket reports the repo-relative path, parts, Title, and Status', () => {
  const repo = makeRepo();
  try {
    const resolved = resolveTicket(repo, path.join(repo, TICKET));
    assert.equal(resolved.ticket, TICKET);
    assert.deepEqual(resolved.parts, { feature: 'demo', number: '01', slug: 'do-the-thing' });
    assert.equal(resolved.title, 'Do the thing');
    assert.equal(resolved.status, 'ready-for-agent');
  } finally {
    cleanup(repo);
  }
});

test('resolveTicket returns an error for a missing file, a non-ticket path, and no frontmatter', () => {
  const repo = makeRepo();
  try {
    assert.match(resolveTicket(repo, path.join(repo, 'nope.md')).error, /no such file/);
    assert.match(resolveTicket(repo, path.join(repo, 'README.md')).error, /not a ticket path/);

    const bare = path.join(repo, '.seed', 'issues', 'demo', 'issues', '02-bare.md');
    writeFileSync(bare, 'no frontmatter here\n');
    assert.match(resolveTicket(repo, bare).error, /missing frontmatter block/);
  } finally {
    cleanup(repo);
  }
});

test('seed-start claims the ticket, binds the session, and prints the pipeline position', () => {
  const repo = makeRepo();
  try {
    const output = run('seed-start.mjs', [TICKET], repo);
    assert.match(read(repo, TICKET), /^---\nTitle: Do the thing\nStatus: claimed\n/);
    assert.match(output, /Claimed demo #01 - Do the thing/);
    assert.match(output, /grill -> tickets -> \[implement\] -> close/);
    assert.match(read(repo, '.seed/issues/INDEX.md'), /claimed/);

    const store = JSON.parse(read(repo, '.seed/.sessions.json'));
    assert.equal(store.sessions[SESSION].ticket, TICKET);
  } finally {
    cleanup(repo);
  }
});

test('seed-start is idempotent on a ticket already claimed', () => {
  const repo = makeRepo(ticketFile({ status: 'claimed' }));
  try {
    run('seed-start.mjs', [TICKET], repo);
    assert.match(read(repo, TICKET), /Status: claimed/);
    assert.equal(JSON.parse(read(repo, '.seed/.sessions.json')).sessions[SESSION].ticket, TICKET);
  } finally {
    cleanup(repo);
  }
});

test('seed-start refuses an already-closed ticket and a path that is not a ticket', () => {
  const repo = makeRepo(ticketFile({ status: 'done' }));
  try {
    assert.match(runExpectingFailure('seed-start.mjs', [TICKET], repo), /already "done"/);
    assert.match(runExpectingFailure('seed-start.mjs', ['README.md'], repo), /not a ticket path/);
  } finally {
    cleanup(repo);
  }
});

test('seed-close bundles work, ticket, and index into one commit with a Ticket trailer', () => {
  const repo = makeRepo();
  try {
    run('seed-start.mjs', [TICKET], repo);
    writeFileSync(path.join(repo, 'src.mjs'), 'export const thing = 1;\n');
    run('seed-close.mjs', [TICKET, '-m', 'Do the thing'], repo);

    assert.match(read(repo, TICKET), /Status: done/);
    assert.deepEqual(subjects(repo), ['Do the thing', 'Initial']);

    const files = git(['show', '--name-only', '--format=', 'HEAD'], repo);
    assert.match(files, /src\.mjs/);
    assert.match(files, /01-do-the-thing\.md/);
    assert.match(files, /INDEX\.md/);
    assert.match(git(['log', '-1', '--format=%B'], repo), new RegExp(`Ticket: ${TICKET}`));
    assert.doesNotMatch(files, /\.sessions\.json/);
  } finally {
    cleanup(repo);
  }
});

test('seed-close keeps the session store out of the commit when nothing gitignores it', () => {
  const repo = makeRepo(ticketFile(), { gitignoreStore: false });
  try {
    run('seed-start.mjs', [TICKET], repo);
    run('seed-close.mjs', [TICKET, '-m', 'Do the thing'], repo);
    assert.doesNotMatch(
      git(['show', '--name-only', '--format=', 'HEAD'], repo),
      /\.sessions\.json/,
    );
  } finally {
    cleanup(repo);
  }
});

test('seed-close refuses when a live foreign claim meets an unrelated modified file', () => {
  const repo = makeRepo();
  try {
    writeForeignClaim(repo);
    writeFileSync(path.join(repo, 'README.md'), 'changed\n');
    const output = runExpectingFailure('seed-close.mjs', [TICKET, '-m', 'Do the thing'], repo);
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
    const output = runExpectingFailure('seed-close.mjs', [TICKET, '-m', 'Do the thing'], repo);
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
    run('seed-close.mjs', [TICKET, '-m', 'Do the thing'], repo);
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
    const output = runExpectingFailure('seed-close.mjs', [TICKET, '-m', 'Do the thing'], repo);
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
    run('seed-close.mjs', [TICKET, '-m', 'Do the thing'], repo);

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
    runExpectingFailure('seed-close.mjs', [TICKET, '-m', 'Do the thing'], repo);
    rmSync(path.join(repo, 'debug.log'));
    run('seed-close.mjs', [TICKET, '-m', 'Do the thing'], repo);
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
      'seed-close.mjs',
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
      'seed-close.mjs',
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
    const output = run('seed-close.mjs', [TICKET, '-m', 'Do the thing'], repo);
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
    const output = run('seed-close.mjs', [TICKET, '-m', 'Do the thing'], repo);
    const files = git(['show', '--name-only', '--format=', 'HEAD'], repo).trim().split('\n');
    assert.equal(files.length, 3); // ticket, INDEX.md, src.mjs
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
    const output = run(
      'seed-close.mjs',
      [TICKET, '-m', 'Do the thing', '--note-file', notePath],
      repo,
    );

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

test('seed-close falls back to the ticket Title as the commit subject', () => {
  const repo = makeRepo();
  try {
    run('seed-close.mjs', [TICKET], repo);
    assert.equal(subjects(repo)[0], 'Do the thing');
  } finally {
    cleanup(repo);
  }
});

test('seed-close refuses a terminal status while acceptance criteria are unmet, leaving the ticket untouched', () => {
  const repo = makeRepo(ticketFile({ checked: false }));
  try {
    const output = runExpectingFailure('seed-close.mjs', [TICKET, '-m', 'Do the thing'], repo);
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
    run('seed-close.mjs', [TICKET, '--status', 'wontfix', '-m', 'Abandon the thing'], repo);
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
    run('seed-close.mjs', [TICKET, '-m', 'Do the thing', '--note-file', notePath], repo);

    assert.match(read(repo, TICKET), /## Comments\n\nVerified on staging\.\n/);
    assert.deepEqual(subjects(repo), ['Close ticket 01: Do the thing', 'Do the thing', 'Initial']);

    const closureMessage = git(['log', '-1', '--format=%B', 'HEAD'], repo);
    assert.match(closureMessage, /Verified on staging\./);
    assert.match(closureMessage, new RegExp(`Ticket: ${TICKET}`));

    const closureFiles = git(['show', '--name-only', '--format=', 'HEAD'], repo);
    assert.match(closureFiles, /01-do-the-thing\.md/);
    assert.match(closureFiles, /INDEX\.md/);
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
    run('seed-close.mjs', [TICKET, '--note-file', notePath], repo);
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
    run('seed-close.mjs', [TICKET, '-m', 'Do the thing', '--note-file', notePath], repo);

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
    run('seed-close.mjs', [TICKET, '-m', 'Do the thing', '--note-file', notePath], repo);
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
    run('seed-close.mjs', [TICKET, '-m', 'Do the thing'], repo);
    const output = runExpectingFailure('seed-close.mjs', [TICKET, '-m', 'Again'], repo);
    assert.match(output, /already "done"/);
    assert.match(output, /seed:new-issue/);
    assert.deepEqual(subjects(repo), ['Do the thing', 'Initial']);
  } finally {
    cleanup(repo);
  }
});

test('seed-close reports a --note-file that is missing or empty', () => {
  const repo = makeRepo();
  try {
    const missing = path.join(repo, 'nope.md');
    assert.match(
      runExpectingFailure('seed-close.mjs', [TICKET, '--note-file', missing], repo),
      /no such file/,
    );
    const empty = path.join(repo, 'empty.md');
    writeFileSync(empty, '   \n');
    assert.match(
      runExpectingFailure('seed-close.mjs', [TICKET, '--note-file', empty], repo),
      /is empty/,
    );
    assert.match(read(repo, TICKET), /Status: ready-for-agent/);
  } finally {
    cleanup(repo);
  }
});

test('the Stop hook nudges an unbound session once, then stays quiet', () => {
  const repo = makeRepo();
  try {
    const first = runHook(repo, { session_id: 'unbound-session' });
    assert.match(first.systemMessage, /seed:start/);
    assert.deepEqual(runHook(repo, { session_id: 'unbound-session' }), {});
  } finally {
    cleanup(repo);
  }
});

test('the Stop hook warns — never blocks — while the bound ticket is still open', () => {
  const repo = makeRepo();
  try {
    run('seed-start.mjs', [TICKET], repo);
    const decision = runHook(repo, { session_id: SESSION });
    assert.match(decision.systemMessage, /still open/);
    assert.match(decision.systemMessage, /seed:close/);
    assert.equal(decision.decision, undefined);
  } finally {
    cleanup(repo);
  }
});

test('the Stop hook goes quiet once the bound ticket is closed', () => {
  const repo = makeRepo();
  try {
    run('seed-start.mjs', [TICKET], repo);
    run('seed-close.mjs', [TICKET, '-m', 'Do the thing'], repo);
    assert.deepEqual(runHook(repo, { session_id: SESSION }), {});
  } finally {
    cleanup(repo);
  }
});
