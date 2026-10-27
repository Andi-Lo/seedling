// Seedling's, overwritten on every apply -- local edits are lost. Project changes go to CLAUDE.md.
// `npm run sync-default-branch` -- brings the current worktree's branch up to date with
// origin/<default-branch>. Refuses before touching anything on a dirty tree, from the main
// worktree, or when already on the default branch; otherwise fetches and picks a strategy
// automatically -- rebase if the branch has never been pushed under its own name, merge if it
// has, so a shared/reviewed history is never rewritten. Never pushes, never aborts a conflict.
// See .seed/issues/worktree-sync/spec.md for the full rationale.
import { execFileSync } from 'node:child_process';
import { git, defaultBranch, currentBranch, listWorktrees } from './reap.mjs';
import { isWorkingTreeClean } from './release.mjs';

export const CONFLICT_SKILL_PATH = 'skills/resolving-merge-conflicts/SKILL.md';

// Reimplemented, not imported from .claude/skills/seed/scripts/tracker/git.mjs's own isMainWorktree -- .seed/
// ships as an independently copyable bundle (see that file's header comment) and can't share an
// import across that boundary in either direction. Uses listWorktrees from ./reap.mjs, the same
// git plumbing this module already imports for defaultBranch/currentBranch, rather than
// re-parsing `git worktree list` a third time in this repo.
function isMainWorktree(cwd) {
  const root = git(['rev-parse', '--show-toplevel'], cwd).trim();
  const [main] = listWorktrees(cwd);
  return main?.path === root;
}

// Refuses before doing anything, in the three cases the spec calls out -- returns a message for
// console.error, or null when it's safe to proceed. No git state is touched by any of these
// checks themselves.
export function checkPreconditions(cwd) {
  if (!isWorkingTreeClean(cwd)) {
    return (
      'Refusing to sync: the working tree is dirty. Commit or stash your changes by hand first ' +
      '-- `git stash` is shared across every worktree of this repository, so this script never ' +
      'auto-stashes.'
    );
  }
  if (isMainWorktree(cwd)) {
    return (
      "Refusing to sync: this is the repository's main worktree, which stays on the default " +
      'branch by convention -- there is nothing to sync here.'
    );
  }
  const target = defaultBranch(cwd);
  const branch = currentBranch(cwd);
  if (branch === target) {
    return `Refusing to sync: the current branch is already the default branch (${target}).`;
  }
  return null;
}

export function fetchOrigin(cwd) {
  git(['fetch', '--prune', 'origin'], cwd);
}

// Rebase when this branch has never been pushed under its own name (no origin/<branch> yet, so
// nothing shared could be rewritten); merge otherwise, so a shared/reviewed history is never
// rewritten. Must run after fetchOrigin so the remote-tracking ref is current.
export function chooseStrategy(cwd, branch) {
  try {
    git(['rev-parse', '--verify', '--quiet', `refs/remotes/origin/${branch}`], cwd);
    return 'merge';
  } catch {
    return 'rebase';
  }
}

// True once git has actually stopped mid-rebase/mid-merge (REBASE_HEAD/MERGE_HEAD present) --
// as opposed to `git rebase`/`git merge` exiting non-zero for some other reason (a commit hook
// rejection, a GPG-signing failure), which is a real failure but not the conflict this script
// hands off to skills/resolving-merge-conflicts/SKILL.md for.
function isMidOperation(cwd, strategy) {
  const headRef = strategy === 'rebase' ? 'REBASE_HEAD' : 'MERGE_HEAD';
  try {
    git(['rev-parse', '--verify', '--quiet', headRef], cwd);
    return true;
  } catch {
    return false;
  }
}

// Runs with inherited stdio so a conflict's native git output reaches the terminal directly
// instead of being captured and re-printed. On a real conflict this never runs `--abort` -- the
// repo is left exactly where git stopped, mid-rebase/mid-merge, for a human to resolve. A
// non-conflict failure (git exits non-zero but never entered a mid-operation state) is rethrown
// instead of being reported as a conflict.
export function attemptSync(cwd, strategy, target) {
  const args =
    strategy === 'rebase'
      ? ['rebase', `origin/${target}`]
      : ['merge', `origin/${target}`, '--no-edit'];
  try {
    execFileSync('git', args, { cwd, stdio: 'inherit' });
    return { conflict: false };
  } catch (error) {
    if (isMidOperation(cwd, strategy)) return { conflict: true };
    throw error;
  }
}

export function nextPushCommand(strategy, branch) {
  return strategy === 'rebase' ? `git push -u origin ${branch}` : 'git push';
}

// Pure precondition check, no mutation -- mirrors planReap's plan/execute split in ./reap.mjs.
export function planSync(cwd) {
  const refusal = checkPreconditions(cwd);
  if (refusal) return { action: 'refuse', reason: refusal };
  return { action: 'sync', branch: currentBranch(cwd), target: defaultBranch(cwd) };
}

// Fetches and attempts the update -- only ever called with a plan whose action is 'sync'.
export function executeSync(cwd, plan) {
  fetchOrigin(cwd);
  const strategy = chooseStrategy(cwd, plan.branch);
  // Commits origin/<target> has that this branch doesn't yet, counted before the rebase/merge
  // moves HEAD -- the "commits replayed/merged" half of the success summary.
  const commitCount = Number(
    git(['rev-list', '--count', `HEAD..origin/${plan.target}`], cwd).trim(),
  );
  const { conflict } = attemptSync(cwd, strategy, plan.target);
  if (conflict) return { strategy, conflict: true };
  return {
    strategy,
    conflict: false,
    commitCount,
    newTip: git(['rev-parse', 'HEAD'], cwd).trim(),
  };
}
