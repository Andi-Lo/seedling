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
import { parseCloseArgs, closureCommitSubject } from './seed-close.mjs';
import { buildCommitMessage } from './seed-git.mjs';
import { resolveTicket } from './seed-ticket.mjs';

const scriptsDir = path.resolve(import.meta.dirname, '..');
const SESSION = 'test-session-id';
const TICKET = '.seed/issues/demo/issues/01-do-the-thing.md';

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
    note: undefined,
    errors: [],
  });
});

test('parseCloseArgs reads --status, --message, and --note', () => {
  const parsed = parseCloseArgs([TICKET, '--status', 'wontfix', '-m', 'Subject', '--note', 'Why']);
  assert.equal(parsed.status, 'wontfix');
  assert.equal(parsed.message, 'Subject');
  assert.equal(parsed.note, 'Why');
  assert.deepEqual(parsed.errors, []);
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

test('seed-close --note records the note on the ticket and splits the closing commit', () => {
  const repo = makeRepo();
  try {
    writeFileSync(path.join(repo, 'src.mjs'), 'export const thing = 1;\n');
    run('seed-close.mjs', [TICKET, '-m', 'Do the thing', '--note', 'Verified on staging.'], repo);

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

test('seed-close --note commits the closure alone when there is no implementation work left', () => {
  const repo = makeRepo();
  try {
    run('seed-close.mjs', [TICKET, '--note', 'Landed in an earlier commit.'], repo);
    assert.deepEqual(subjects(repo), ['Close ticket 01: Do the thing', 'Initial']);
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
