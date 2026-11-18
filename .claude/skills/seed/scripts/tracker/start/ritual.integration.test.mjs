/* eslint-disable */
// End-to-end tests for the start/close ritual: seed-start.mjs, seed-close.mjs, and the Stop-gate
// glue in seed-session-hook.mjs. They share one fixture — a throwaway git repo with a `.seed/`
// tree — because the ritual is only meaningful against a real repo (it commits), so the three
// scripts are tested together rather than each rebuilding the same repo.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, realpathSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import {
  closureCommitSubject,
  cruftPaths,
  cruftRefusal,
  foreignClaimRefusal,
  parseCloseArgs,
  pathsToAdd,
  planCloseGuard,
  planStagedPaths,
  terminalStatusRefusal,
} from '../close/close-plan.mjs';
import { buildCommitMessage, isMainWorktree, untrackedPaths } from '../git.mjs';
import { ALLOW_MAIN_WORKTREE_ENV, mainWorktreeRefusal } from './claim-refusals.mjs';
import { resolveTicket } from '../ticket.mjs';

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
  ticketFile,
} from './ritual-fixture.integration.test.mjs';

function runHook(repo, payload) {
  return JSON.parse(
    execFileSync('node', [seedEntry, 'hook', 'Stop'], {
      cwd: repo,
      env: { ...process.env, SEED_SESSION_ID: '', CLAUDE_PROJECT_DIR: repo },
      input: JSON.stringify({ cwd: repo, ...payload }),
      encoding: 'utf8',
      stdio: ['pipe', 'pipe', 'pipe'],
    }),
  );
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
  assert.equal(
    buildCommitMessage({ subject: 'Do the thing', ticket: TICKET, lessonsShown: ['aaaa1111'] }),
    `Do the thing\n\nTicket: ${TICKET}\nLessons-shown: aaaa1111\n`,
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
    dirtyPaths: [TICKET, '.seed/.local/INDEX.md'],
    excludedPaths: [TICKET, '.seed/.local/INDEX.md'],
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

test('planStagedPaths stages everything when the baseline is empty (clean tree at claim)', () => {
  const plan = planStagedPaths({
    baseline: [],
    dirty: ['src.mjs', TICKET, '.seed/.local/INDEX.md'],
    bookkeeping: [TICKET, '.seed/.local/INDEX.md'],
  });
  assert.deepEqual(plan, { staged: ['src.mjs', TICKET, '.seed/.local/INDEX.md'], withheld: [] });
});

test('planStagedPaths withholds a baseline path even when this ticket later edits it', () => {
  const plan = planStagedPaths({
    baseline: ['shared.md'],
    dirty: ['shared.md', 'src.mjs'],
    bookkeeping: [],
  });
  assert.deepEqual(plan, { staged: ['src.mjs'], withheld: ['shared.md'] });
});

test("planStagedPaths stages the ticket's own bookkeeping even when it was already in the baseline", () => {
  const plan = planStagedPaths({
    baseline: [TICKET, '.seed/.local/INDEX.md', 'peer-draft.md'],
    dirty: [TICKET, '.seed/.local/INDEX.md', 'peer-draft.md'],
    bookkeeping: [TICKET, '.seed/.local/INDEX.md'],
  });
  assert.deepEqual(plan, {
    staged: [TICKET, '.seed/.local/INDEX.md'],
    withheld: ['peer-draft.md'],
  });
});

test('planStagedPaths stages a deletion the same as any other path new since the baseline', () => {
  const plan = planStagedPaths({
    baseline: ['keep-withheld.md'],
    dirty: ['keep-withheld.md', 'removed.mjs'],
    bookkeeping: [],
  });
  assert.deepEqual(plan, { staged: ['removed.mjs'], withheld: ['keep-withheld.md'] });
});

// The three shapes of a removal the index already records, as `git status --no-renames` lists
// them: a directory under `git rm -r`, a file under `git rm --cached` that .gitignore now covers,
// and the old path of a `git mv`. Each stays in the plan's staged paths and needs no `git add`.
for (const { name, dirty, removals, added } of [
  {
    name: 'git rm -r',
    dirty: ['old-dir/one.mjs', 'old-dir/two.mjs'],
    removals: ['old-dir/one.mjs', 'old-dir/two.mjs'],
    added: [],
  },
  {
    name: 'git rm --cached plus .gitignore',
    dirty: ['generated.json', '.gitignore'],
    removals: ['generated.json'],
    added: ['.gitignore'],
  },
  {
    name: 'git mv',
    dirty: ['old-name.mjs', 'new-name.mjs'],
    removals: ['old-name.mjs'],
    added: ['new-name.mjs'],
  },
]) {
  test(`planStagedPaths keeps a ${name} removal in the commit but pathsToAdd leaves it out`, () => {
    const plan = planStagedPaths({ baseline: [], dirty, bookkeeping: [] });
    assert.deepEqual(plan.staged, dirty);
    assert.deepEqual(pathsToAdd({ staged: plan.staged, stagedRemovals: removals }), added);
  });
}

test('pathsToAdd keeps a deletion the index does not record yet', () => {
  assert.deepEqual(pathsToAdd({ staged: ['gone.mjs', 'src.mjs'], stagedRemovals: [] }), [
    'gone.mjs',
    'src.mjs',
  ]);
});

test('planStagedPaths never stages or reports an excluded path', () => {
  const plan = planStagedPaths({
    baseline: [],
    dirty: ['.seed/.local/sessions.json', 'src.mjs'],
    bookkeeping: [],
    exclude: ['.seed/.local/sessions.json'],
  });
  assert.deepEqual(plan, { staged: ['src.mjs'], withheld: [] });
});

test('mainWorktreeRefusal is silent off the main worktree', () => {
  assert.equal(mainWorktreeRefusal({ isMainWorktree: false, env: {} }), null);
});

test('mainWorktreeRefusal refuses on the main worktree, naming both fixes and the env escape hatch', () => {
  const refusal = mainWorktreeRefusal({ isMainWorktree: true, env: {} });
  assert.match(refusal, /EnterWorktree/);
  assert.match(refusal, /git worktree add/);
  assert.match(refusal, new RegExp(ALLOW_MAIN_WORKTREE_ENV));
});

test('mainWorktreeRefusal is bypassed once SEED_ALLOW_MAIN_WORKTREE is set', () => {
  assert.equal(
    mainWorktreeRefusal({ isMainWorktree: true, env: { [ALLOW_MAIN_WORKTREE_ENV]: '1' } }),
    null,
  );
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
    const output = run('start', [TICKET], repo);
    assert.match(read(repo, TICKET), /^---\nTitle: Do the thing\nStatus: claimed\n/);
    assert.match(output, /Claimed demo #01 - Do the thing/);
    assert.match(output, /grill -> tickets -> \[implement\] -> close/);
    assert.match(read(repo, '.seed/.local/INDEX.md'), /claimed/);

    const store = JSON.parse(read(repo, '.seed/.local/sessions.json'));
    assert.equal(store.sessions[SESSION].ticket, TICKET);
  } finally {
    cleanup(repo);
  }
});

test('seed-start is idempotent on a ticket already claimed', () => {
  const repo = makeRepo(ticketFile({ status: 'claimed' }));
  try {
    run('start', [TICKET], repo);
    assert.match(read(repo, TICKET), /Status: claimed/);
    assert.equal(
      JSON.parse(read(repo, '.seed/.local/sessions.json')).sessions[SESSION].ticket,
      TICKET,
    );
  } finally {
    cleanup(repo);
  }
});

test('seed-start refuses an already-closed ticket and a path that is not a ticket', () => {
  const repo = makeRepo(ticketFile({ status: 'done' }));
  try {
    assert.match(runExpectingFailure('start', [TICKET], repo), /already "done"/);
    assert.match(runExpectingFailure('start', ['README.md'], repo), /not a ticket path/);
  } finally {
    cleanup(repo);
  }
});

test('isMainWorktree is true for the main worktree and false for a linked one', () => {
  const repo = makeRepo();
  const linked = realpathSync.native(mkdtempSync(path.join(tmpdir(), 'seed-worktree-')));
  try {
    git(['worktree', 'add', linked, '-b', 'claude/linked'], repo);
    assert.equal(isMainWorktree(repo), true);
    assert.equal(isMainWorktree(linked), false);
  } finally {
    git(['worktree', 'remove', '--force', linked], repo);
    cleanup(repo);
  }
});

test("seed-start refuses to bind a claim from the repository's main worktree, leaving the ticket and session store untouched", () => {
  const repo = makeRepo();
  try {
    const output = runExpectingFailure('start', [TICKET], repo, {
      allowMainWorktree: false,
    });
    assert.match(output, /main worktree/);
    assert.match(output, /EnterWorktree/);
    assert.match(output, /git worktree add/);
    assert.match(output, new RegExp(ALLOW_MAIN_WORKTREE_ENV));
    assert.match(read(repo, TICKET), /Status: ready-for-agent/);
    assert.ok(!existsSync(path.join(repo, '.seed', '.local', 'sessions.json')));
  } finally {
    cleanup(repo);
  }
});

test('SEED_ALLOW_MAIN_WORKTREE=1 bypasses the main-worktree refusal', () => {
  const repo = makeRepo();
  try {
    const output = run('start', [TICKET], repo, {
      allowMainWorktree: false,
      env: { [ALLOW_MAIN_WORKTREE_ENV]: '1' },
    });
    assert.match(output, /Claimed demo #01 - Do the thing/);
    assert.match(read(repo, TICKET), /Status: claimed/);
  } finally {
    cleanup(repo);
  }
});

test('seed-start succeeds unchanged from a linked worktree, with no escape hatch needed', () => {
  const repo = makeRepo();
  const linked = realpathSync.native(mkdtempSync(path.join(tmpdir(), 'seed-worktree-')));
  try {
    git(['worktree', 'add', linked, '-b', 'claude/linked'], repo);
    const output = run('start', [TICKET], linked, { allowMainWorktree: false });
    assert.match(output, /Claimed demo #01 - Do the thing/);
    assert.match(read(linked, TICKET), /Status: claimed/);
  } finally {
    git(['worktree', 'remove', '--force', linked], repo);
    cleanup(repo);
  }
});

test('the main-worktree refusal never fires on seed:close, even without the escape hatch', () => {
  const repo = makeRepo();
  try {
    run('start', [TICKET], repo);
    writeFileSync(path.join(repo, 'src.mjs'), 'export const thing = 1;\n');
    const output = run('close', [TICKET, '-m', 'Do the thing'], repo, {
      allowMainWorktree: false,
    });
    assert.match(output, /Closed demo #01/);
    assert.match(read(repo, TICKET), /Status: done/);
  } finally {
    cleanup(repo);
  }
});

test('the Stop hook stays quiet for an unbound session, every time', () => {
  const repo = makeRepo();
  try {
    assert.deepEqual(runHook(repo, { session_id: 'unbound-session' }), {});
    assert.deepEqual(runHook(repo, { session_id: 'unbound-session' }), {});
  } finally {
    cleanup(repo);
  }
});

test('the Stop hook warns — never blocks — while the bound ticket is still open', () => {
  const repo = makeRepo();
  try {
    run('start', [TICKET], repo);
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
    run('start', [TICKET], repo);
    run('close', [TICKET, '-m', 'Do the thing'], repo);
    assert.deepEqual(runHook(repo, { session_id: SESSION }), {});
  } finally {
    cleanup(repo);
  }
});
