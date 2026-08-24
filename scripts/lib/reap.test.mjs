import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { planReap, executeReap, localBranches } from './reap.mjs';

function git(args, cwd) {
  return execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
}

// `git worktree list --porcelain` always prints forward slashes, even on Windows, while
// mkdtempSync/realpathSync.native return backslash paths there -- normalize before comparing.
function toPosix(p) {
  return p.replace(/\\/g, '/');
}

function commit(repo, file, message) {
  writeFileSync(path.join(repo, file), `${message}\n`);
  git(['add', '-A'], repo);
  git(['commit', '-m', message], repo);
}

function makeRepo() {
  const repo = realpathSync.native(mkdtempSync(path.join(tmpdir(), 'reap-')));
  git(['init', '-b', 'master'], repo);
  git(['config', 'user.email', 'test@example.com'], repo);
  git(['config', 'user.name', 'Test'], repo);
  git(['config', 'commit.gpgsign', 'false'], repo);
  commit(repo, 'README.md', 'Initial');
  return repo;
}

// Builds a repo with: a `merged` branch fully merged into master, an `unmerged` branch with a
// commit master doesn't have, a `template` branch (merged, but protected by name), a worktree on
// a merged branch, and a worktree on an unmerged branch.
function makeReapFixture() {
  const repo = makeRepo();

  git(['checkout', '-b', 'merged'], repo);
  commit(repo, 'merged.txt', 'merged work');
  git(['checkout', 'master'], repo);
  git(['merge', '--no-edit', 'merged'], repo);

  git(['checkout', '-b', 'unmerged'], repo);
  commit(repo, 'unmerged.txt', 'unmerged work');
  git(['checkout', 'master'], repo);

  git(['checkout', '-b', 'template'], repo);
  git(['checkout', 'master'], repo);
  git(['merge', '--no-edit', 'template'], repo);

  git(['branch', 'merged-worktree-branch'], repo);
  const mergedWorktreePath = realpathSync.native(mkdtempSync(path.join(tmpdir(), 'reap-wt-')));
  rmSync(mergedWorktreePath, { recursive: true, force: true });
  git(['worktree', 'add', mergedWorktreePath, 'merged-worktree-branch'], repo);
  commit(mergedWorktreePath, 'wt.txt', 'worktree work');
  git(['checkout', 'master'], repo);
  git(['merge', '--no-edit', 'merged-worktree-branch'], repo);

  git(['branch', 'unmerged-worktree-branch'], repo);
  const unmergedWorktreePath = realpathSync.native(mkdtempSync(path.join(tmpdir(), 'reap-wt-')));
  rmSync(unmergedWorktreePath, { recursive: true, force: true });
  git(['worktree', 'add', unmergedWorktreePath, 'unmerged-worktree-branch'], repo);
  commit(unmergedWorktreePath, 'wt-unmerged.txt', 'unmerged worktree work');
  git(['checkout', 'master'], repo);

  return { repo, mergedWorktreePath, unmergedWorktreePath };
}

test('planReap: reaps merged branches and worktrees, skips unmerged and protected ones', () => {
  const { repo, mergedWorktreePath, unmergedWorktreePath } = makeReapFixture();
  try {
    const plan = planReap(repo);
    assert.equal(plan.target, 'master');

    const branchAction = (name) => plan.branchPlans.find((b) => b.branch === name)?.action;
    assert.equal(branchAction('merged'), 'delete');
    assert.equal(branchAction('unmerged'), 'skip');
    assert.equal(branchAction('template'), 'skip');
    assert.equal(branchAction('merged-worktree-branch'), 'delete');
    assert.equal(branchAction('unmerged-worktree-branch'), 'skip');

    const worktreeAction = (p) => plan.worktreePlans.find((w) => w.path === toPosix(p))?.action;
    assert.equal(worktreeAction(mergedWorktreePath), 'remove');
    assert.equal(worktreeAction(unmergedWorktreePath), 'skip');
  } finally {
    try {
      git(['worktree', 'remove', '--force', mergedWorktreePath], repo);
    } catch {
      /* already removed by the test itself */
    }
    try {
      git(['worktree', 'remove', '--force', unmergedWorktreePath], repo);
    } catch {
      /* already removed by the test itself */
    }
    rmSync(repo, { recursive: true, force: true });
  }
});

test('planReap never marks the currently checked-out branch or the default branch for removal', () => {
  const repo = makeRepo();
  try {
    git(['checkout', '-b', 'current-work'], repo);
    commit(repo, 'work.txt', 'in progress');

    const plan = planReap(repo);
    assert.equal(
      plan.branchPlans.find((b) => b.branch === 'current-work')?.action,
      'skip',
      'the checked-out branch must never be reaped even if it happened to be merged',
    );
    assert.equal(
      plan.branchPlans.some((b) => b.branch === plan.target),
      false,
      'the default branch never appears in its own reap plan',
    );
  } finally {
    rmSync(repo, { recursive: true, force: true });
  }
});

test('never removes the worktree reap is actually running from, even when its branch is merged', () => {
  const repo = makeRepo();
  git(['branch', 'running-from-here'], repo);
  const runningWorktreePath = realpathSync.native(mkdtempSync(path.join(tmpdir(), 'reap-wt-')));
  rmSync(runningWorktreePath, { recursive: true, force: true });
  git(['worktree', 'add', runningWorktreePath, 'running-from-here'], repo);
  git(['merge', '--no-edit', 'running-from-here'], repo); // now an ancestor of master

  try {
    // planReap/executeReap invoked with cwd == the linked worktree itself, not the main
    // checkout -- the exact way `npm run reap` is actually run in this repo's own worktrees.
    const plan = planReap(runningWorktreePath);
    assert.equal(
      plan.worktreePlans.find((w) => w.path === toPosix(runningWorktreePath)),
      undefined,
      'the running worktree must never appear as a removal candidate, merged or not',
    );

    const result = executeReap(runningWorktreePath, plan);
    assert.deepEqual(result.errors, []);
    assert.equal(result.removedWorktrees.includes(toPosix(runningWorktreePath)), false);

    const worktreeList = git(['worktree', 'list'], repo);
    assert.equal(worktreeList.includes(toPosix(runningWorktreePath)), true);
  } finally {
    try {
      git(['worktree', 'remove', '--force', runningWorktreePath], repo);
    } catch {
      /* best-effort cleanup */
    }
    rmSync(repo, { recursive: true, force: true });
  }
});

test('executeReap actually removes merged worktrees and deletes merged branches, and leaves unmerged ones untouched', () => {
  const { repo, mergedWorktreePath, unmergedWorktreePath } = makeReapFixture();
  try {
    const plan = planReap(repo);
    const result = executeReap(repo, plan);

    assert.deepEqual(result.errors, []);
    assert.ok(result.removedWorktrees.includes(toPosix(mergedWorktreePath)));
    assert.ok(result.removedBranches.includes('merged'));
    assert.ok(result.removedBranches.includes('merged-worktree-branch'));

    const remaining = new Set(localBranches(repo));
    assert.equal(remaining.has('merged'), false);
    assert.equal(remaining.has('merged-worktree-branch'), false);
    assert.equal(remaining.has('unmerged'), true, 'unmerged work must survive');
    assert.equal(remaining.has('template'), true, 'the release branch must survive even merged');
    assert.equal(remaining.has('unmerged-worktree-branch'), true);

    const worktreeList = git(['worktree', 'list'], repo);
    assert.equal(worktreeList.includes(toPosix(mergedWorktreePath)), false);
    assert.equal(worktreeList.includes(toPosix(unmergedWorktreePath)), true);
  } finally {
    try {
      git(['worktree', 'remove', '--force', unmergedWorktreePath], repo);
    } catch {
      /* best-effort cleanup */
    }
    rmSync(repo, { recursive: true, force: true });
  }
});

test('a protected branch is never deleted even when it is an ancestor of the default branch', () => {
  const repo = makeRepo();
  try {
    git(['checkout', '-b', 'template'], repo);
    git(['checkout', 'master'], repo);
    git(['merge', '--no-edit', 'template'], repo);

    const plan = planReap(repo);
    const result = executeReap(repo, plan);

    assert.equal(result.removedBranches.includes('template'), false);
    assert.ok(new Set(localBranches(repo)).has('template'));
  } finally {
    rmSync(repo, { recursive: true, force: true });
  }
});
