import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import {
  planSync,
  executeSync,
  chooseStrategy,
  nextPushCommand,
  attemptSync,
} from './sync-default-branch.mjs';

function git(args, cwd) {
  return execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
}

function commit(repo, file, message) {
  writeFileSync(path.join(repo, file), `${message}\n`);
  git(['add', '-A'], repo);
  git(['commit', '-m', message], repo);
}

function isMidRebase(cwd) {
  try {
    git(['rev-parse', '--verify', '-q', 'REBASE_HEAD'], cwd);
    return true;
  } catch {
    return false;
  }
}

function isMidMerge(cwd) {
  try {
    git(['rev-parse', '--verify', '-q', 'MERGE_HEAD'], cwd);
    return true;
  } catch {
    return false;
  }
}

function configureIdentity(repo) {
  git(['config', 'user.email', 'test@example.com'], repo);
  git(['config', 'user.name', 'Test'], repo);
  git(['config', 'commit.gpgsign', 'false'], repo);
}

// An "origin" repo plus a working clone of it -- unlike reap.integration.test.mjs, sync-default-branch needs
// a real remote to fetch from, not just local branches. The clone is the repository's main
// worktree; each test adds linked worktrees off it with `addWorktree` below.
function makeOriginAndClone() {
  const origin = realpathSync.native(mkdtempSync(path.join(tmpdir(), 'sync-origin-')));
  git(['init', '-b', 'master'], origin);
  configureIdentity(origin);
  commit(origin, 'README.md', 'Initial');

  const clone = realpathSync.native(mkdtempSync(path.join(tmpdir(), 'sync-clone-')));
  rmSync(clone, { recursive: true, force: true });
  git(['clone', origin, clone], tmpdir());
  configureIdentity(clone);

  return { origin, clone };
}

function addWorktree(clone, branch, { newBranch = true, from = 'master' } = {}) {
  const wtPath = realpathSync.native(mkdtempSync(path.join(tmpdir(), 'sync-wt-')));
  rmSync(wtPath, { recursive: true, force: true });
  if (newBranch) {
    git(['worktree', 'add', wtPath, '-b', branch, from], clone);
  } else {
    git(['worktree', 'add', wtPath, branch], clone);
  }
  configureIdentity(wtPath);
  return wtPath;
}

function cleanup({ origin, clone, worktrees = [] }) {
  for (const wt of worktrees) {
    try {
      git(['worktree', 'remove', '--force', wt], clone);
    } catch {
      /* best-effort cleanup */
    }
    rmSync(wt, { recursive: true, force: true });
  }
  rmSync(clone, { recursive: true, force: true });
  rmSync(origin, { recursive: true, force: true });
}

test('planSync refuses on a dirty working tree, leaving git state untouched', () => {
  const { origin, clone } = makeOriginAndClone();
  const wt = addWorktree(clone, 'feature-dirty');
  try {
    writeFileSync(path.join(wt, 'scratch.txt'), 'uncommitted\n');

    const plan = planSync(wt);
    assert.equal(plan.action, 'refuse');
    assert.match(plan.reason, /dirty/i);

    const status = git(['status', '--porcelain'], wt);
    assert.match(
      status,
      /scratch\.txt/,
      'the uncommitted file must still be sitting there, untouched',
    );
  } finally {
    cleanup({ origin, clone, worktrees: [wt] });
  }
});

test('planSync refuses when run from the main worktree', () => {
  const { origin, clone } = makeOriginAndClone();
  try {
    const plan = planSync(clone);
    assert.equal(plan.action, 'refuse');
    assert.match(plan.reason, /main worktree/i);
  } finally {
    cleanup({ origin, clone });
  }
});

test('planSync refuses when the current branch is already the default branch', () => {
  const { origin, clone } = makeOriginAndClone();
  // Free up "master" in the clone so a linked worktree can check it out instead.
  git(['checkout', '-b', 'temp-holder'], clone);
  const wt = addWorktree(clone, 'master', { newBranch: false });
  try {
    const plan = planSync(wt);
    assert.equal(plan.action, 'refuse');
    assert.match(plan.reason, /already the default branch/i);
  } finally {
    cleanup({ origin, clone, worktrees: [wt] });
  }
});

test('chooseStrategy picks rebase when origin/<branch> does not exist, merge once it does', () => {
  const { origin, clone } = makeOriginAndClone();
  const wt = addWorktree(clone, 'feature-strategy');
  try {
    commit(wt, 'feature.txt', 'feature work');
    git(['fetch', '--prune', 'origin'], wt);
    assert.equal(chooseStrategy(wt, 'feature-strategy'), 'rebase');

    git(['push', 'origin', 'feature-strategy:feature-strategy'], wt);
    git(['fetch', '--prune', 'origin'], wt);
    assert.equal(chooseStrategy(wt, 'feature-strategy'), 'merge');
  } finally {
    cleanup({ origin, clone, worktrees: [wt] });
  }
});

test('attemptSync rethrows when git fails without entering a mid-rebase state', () => {
  const { origin, clone } = makeOriginAndClone();
  const wt = addWorktree(clone, 'feature-bad-ref');
  try {
    assert.throws(() => attemptSync(wt, 'rebase', 'does-not-exist'));
  } finally {
    cleanup({ origin, clone, worktrees: [wt] });
  }
});

test('a never-pushed branch syncs cleanly by rebasing onto origin/master', () => {
  const { origin, clone } = makeOriginAndClone();
  const wt = addWorktree(clone, 'feature-rebase-ok');
  try {
    commit(wt, 'feature.txt', 'feature work');
    commit(origin, 'origin-change.txt', 'origin moved on'); // never pushed, no origin/<branch>

    const plan = planSync(wt);
    assert.equal(plan.action, 'sync');

    const result = executeSync(wt, plan);
    assert.equal(result.conflict, false);
    assert.equal(result.strategy, 'rebase');
    assert.equal(result.commitCount, 1, 'one commit ("origin moved on") was pulled in');

    const log = git(['log', '--oneline'], wt);
    assert.match(log, /feature work/);
    assert.match(log, /origin moved on/);
    assert.equal(
      git(['merge-base', '--is-ancestor', 'origin/master', 'HEAD'], wt).trim(),
      '',
      'origin/master must be an ancestor of the rebased HEAD',
    );
    assert.equal(
      nextPushCommand(result.strategy, plan.branch),
      'git push -u origin feature-rebase-ok',
    );
  } finally {
    cleanup({ origin, clone, worktrees: [wt] });
  }
});

test('an already-pushed branch syncs cleanly by merging origin/master in', () => {
  const { origin, clone } = makeOriginAndClone();
  const wt = addWorktree(clone, 'feature-merge-ok');
  try {
    commit(wt, 'feature.txt', 'feature work');
    git(['push', 'origin', 'feature-merge-ok:feature-merge-ok'], wt);
    commit(origin, 'origin-change.txt', 'origin moved on');

    const plan = planSync(wt);
    assert.equal(plan.action, 'sync');

    const result = executeSync(wt, plan);
    assert.equal(result.conflict, false);
    assert.equal(result.strategy, 'merge');
    assert.equal(result.commitCount, 1, 'one commit ("origin moved on") was pulled in');

    const log = git(['log', '--oneline'], wt);
    assert.match(log, /feature work/);
    assert.match(log, /origin moved on/);
    assert.equal(
      git(['merge-base', '--is-ancestor', 'origin/master', 'HEAD'], wt).trim(),
      '',
      'origin/master must be an ancestor of the merged HEAD',
    );
    assert.equal(nextPushCommand(result.strategy, plan.branch), 'git push');
  } finally {
    cleanup({ origin, clone, worktrees: [wt] });
  }
});

test('a genuine rebase conflict is left mid-rebase, never aborted', () => {
  const { origin, clone } = makeOriginAndClone();
  const wt = addWorktree(clone, 'feature-rebase-conflict');
  try {
    commit(wt, 'shared.txt', 'feature version');
    commit(origin, 'shared.txt', 'origin version'); // never pushed -- rebase, conflicting edit

    const plan = planSync(wt);
    const result = executeSync(wt, plan);

    assert.equal(result.strategy, 'rebase');
    assert.equal(result.conflict, true);
    assert.equal(isMidRebase(wt), true, 'the repo must be left mid-rebase, not aborted');
  } finally {
    try {
      git(['rebase', '--abort'], wt);
    } catch {
      /* best-effort cleanup so the temp worktree can be removed */
    }
    cleanup({ origin, clone, worktrees: [wt] });
  }
});

test('a genuine merge conflict is left mid-merge, never aborted', () => {
  const { origin, clone } = makeOriginAndClone();
  const wt = addWorktree(clone, 'feature-merge-conflict');
  try {
    commit(wt, 'shared.txt', 'feature version');
    git(['push', 'origin', 'feature-merge-conflict:feature-merge-conflict'], wt);
    commit(origin, 'shared.txt', 'origin version'); // already pushed -- merge, conflicting edit

    const plan = planSync(wt);
    const result = executeSync(wt, plan);

    assert.equal(result.strategy, 'merge');
    assert.equal(result.conflict, true);
    assert.equal(isMidMerge(wt), true, 'the repo must be left mid-merge, not aborted');
  } finally {
    try {
      git(['merge', '--abort'], wt);
    } catch {
      /* best-effort cleanup so the temp worktree can be removed */
    }
    cleanup({ origin, clone, worktrees: [wt] });
  }
});
