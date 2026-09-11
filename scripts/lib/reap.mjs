// Seedling's, overwritten on every apply -- local edits are lost. Project changes go to CLAUDE.md.
// `npm run reap` — git plumbing and the plan/execute split for reaping branches and worktrees
// whose commits are already ancestors of the default branch. "Safe by construction": nothing
// here ever touches a branch or worktree that isn't fully merged, or a protected one, and both
// the worktree removal and the branch delete below still go through git's own non-force
// commands (`worktree remove` without `--force`, `branch -d` not `-D`), so git's own safety
// checks (uncommitted changes, unmerged commits) are a second line of defence behind the
// ancestry check this module does itself.
import { execFileSync } from 'node:child_process';

// This repo's own `template` branch (see scripts/release-template-branch.mjs) is a release
// artifact, not day-to-day work — it must never be reaped even once merged into the default
// branch. Edit this if a project's release branch is named differently.
export const PROTECTED_BRANCHES = new Set(['template']);

export function git(args, cwd) {
  return execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
}

export function defaultBranch(cwd, override) {
  if (override) return override;
  try {
    const ref = git(['symbolic-ref', '--short', 'refs/remotes/origin/HEAD'], cwd).trim();
    return ref.replace(/^origin\//, '');
  } catch {
    // No origin/HEAD tracked (no remote, or it was never set) -- fall through to a local guess.
  }
  const branches = new Set(localBranches(cwd));
  if (branches.has('main')) return 'main';
  if (branches.has('master')) return 'master';
  throw new Error(
    'Could not determine the default branch (no origin/HEAD, no local main/master) -- pass an explicit override.',
  );
}

export function currentBranch(cwd) {
  return git(['rev-parse', '--abbrev-ref', 'HEAD'], cwd).trim();
}

export function localBranches(cwd) {
  return git(['for-each-ref', '--format=%(refname:short)', 'refs/heads/'], cwd)
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
}

export function isAncestor(cwd, branch, of) {
  try {
    git(['merge-base', '--is-ancestor', branch, of], cwd);
    return true;
  } catch {
    return false;
  }
}

// `git worktree list --porcelain` prints one blank-line-separated stanza per worktree, each a
// `key value` line per field; the first stanza is always the main worktree.
export function listWorktrees(cwd) {
  const output = git(['worktree', 'list', '--porcelain'], cwd);
  const entries = [];
  let current = null;
  for (const line of output.split('\n')) {
    if (line.startsWith('worktree ')) {
      current = { path: line.slice('worktree '.length), branch: null };
    } else if (line.startsWith('branch ')) {
      current.branch = line.slice('branch '.length).replace(/^refs\/heads\//, '');
    } else if (line === '' && current) {
      entries.push(current);
      current = null;
    }
  }
  if (current) entries.push(current);
  return entries;
}

// The worktree `cwd` itself sits in -- not necessarily the *main* worktree (`reap` is meant to
// be run from any of them, including a linked one). Removing this one out from under the running
// command would be its own kind of damage, distinct from "unmerged" or "protected", so it gets
// excluded the same way the main worktree already is below.
function currentWorktreePath(cwd) {
  return git(['rev-parse', '--show-toplevel'], cwd).trim();
}

export function planReap(
  cwd,
  { defaultBranchOverride, protectedBranches = PROTECTED_BRANCHES } = {},
) {
  const target = defaultBranch(cwd, defaultBranchOverride);
  const current = currentBranch(cwd);
  const runningFrom = currentWorktreePath(cwd);
  const worktrees = listWorktrees(cwd).map((w) => ({
    ...w,
    isAncestor: w.branch ? isAncestor(cwd, w.branch, target) : false,
  }));
  const mainWorktreePath = worktrees[0]?.path;

  const worktreePlans = worktrees
    .filter((w) => w.path !== mainWorktreePath && w.path !== runningFrom)
    .map((w) => {
      if (!w.branch) return { ...w, action: 'skip', reason: 'detached HEAD' };
      if (protectedBranches.has(w.branch)) {
        return { ...w, action: 'skip', reason: 'protected branch' };
      }
      if (w.branch === target) return { ...w, action: 'skip', reason: 'is the default branch' };
      if (!w.isAncestor) return { ...w, action: 'skip', reason: 'not merged' };
      return { ...w, action: 'remove' };
    });
  const unmergedWorktreeBranches = new Set(
    worktreePlans.filter((w) => w.action === 'skip').map((w) => w.branch),
  );

  const branchPlans = localBranches(cwd)
    .filter((branch) => branch !== target)
    .map((branch) => {
      if (protectedBranches.has(branch))
        return { branch, action: 'skip', reason: 'protected branch' };
      if (branch === current) return { branch, action: 'skip', reason: 'checked out here' };
      if (unmergedWorktreeBranches.has(branch)) {
        return { branch, action: 'skip', reason: 'checked out in an unmerged worktree' };
      }
      if (!isAncestor(cwd, branch, target)) return { branch, action: 'skip', reason: 'not merged' };
      return { branch, action: 'delete' };
    });

  return { target, branchPlans, worktreePlans };
}

export function executeReap(cwd, plan) {
  const result = { removedWorktrees: [], removedBranches: [], errors: [] };

  for (const w of plan.worktreePlans) {
    if (w.action !== 'remove') continue;
    try {
      git(['worktree', 'remove', w.path], cwd);
      result.removedWorktrees.push(w.path);
    } catch (error) {
      result.errors.push(`worktree ${w.path}: ${error.message}`);
    }
  }

  for (const b of plan.branchPlans) {
    if (b.action !== 'delete') continue;
    try {
      git(['branch', '-d', b.branch], cwd);
      result.removedBranches.push(b.branch);
    } catch (error) {
      result.errors.push(`branch ${b.branch}: ${error.message}`);
    }
  }

  return result;
}
