/* eslint-disable */
// The shell steps of `/seed improve`, so a run needs only git and node on the shell side: the
// lock, the run's worktree, and its removal. Each acts on the main checkout, whichever worktree
// the caller stands in.
import {
  appendFileSync,
  closeSync,
  existsSync,
  mkdirSync,
  openSync,
  readFileSync,
  rmSync,
  statSync,
  writeSync,
} from 'node:fs';
import path from 'node:path';
import { defaultBranch, git } from '../tracker/git.mjs';
import { LOCAL_STATE_DIR, localStatePath } from '../tracker/local-state.mjs';

export const LOCK_NAME = 'improve.lock';
export const STALE_LOCK_MS = 24 * 60 * 60 * 1000;
export const BRANCH_PREFIX = 'improve/';
const EXCLUDE_LINE = '/.claude/worktrees/';

function commonDir(cwd) {
  return git(['rev-parse', '--path-format=absolute', '--git-common-dir'], cwd).trim();
}

export function mainCheckout(cwd) {
  return path.resolve(path.dirname(commonDir(cwd)));
}

function createExclusive(file, now) {
  try {
    const fd = openSync(file, 'wx');
    writeSync(fd, `${now.toISOString()}\n`);
    closeSync(fd);
    return true;
  } catch (error) {
    if (error.code === 'EEXIST') return false;
    throw error;
  }
}

/**
 * Takes the lock exclusively. A lock older than a day belongs to a run that died and is replaced.
 * Returns `{ taken, file, since }`, `since` the held or replaced lock's time.
 */
export function takeLock(main, now = new Date()) {
  const file = localStatePath(main, LOCK_NAME);
  if (createExclusive(file, now)) return { taken: true, file, since: null };
  const since = statSync(file).mtime;
  if (now.getTime() - since.getTime() <= STALE_LOCK_MS) return { taken: false, file, since };
  rmSync(file, { force: true });
  return { taken: createExclusive(file, now), file, since };
}

export function releaseLock(main) {
  rmSync(path.join(main, LOCAL_STATE_DIR, LOCK_NAME), { force: true });
}

export function worktreePath(main, branch) {
  return path.join(main, '.claude', 'worktrees', branch.replaceAll('/', '-'));
}

function assertCycleBranch(branch) {
  if (!branch?.startsWith(BRANCH_PREFIX) || branch === BRANCH_PREFIX)
    throw new Error(`not a cycle branch: ${branch ?? '(none)'}; it starts with ${BRANCH_PREFIX}`);
}

function isIgnored(main, target) {
  try {
    git(['check-ignore', '-q', target], main);
    return true;
  } catch (error) {
    if (error.status === 1) return false;
    throw error;
  }
}

/** Creates `branch` off the default branch in its worktree, which the checkout ignores. */
export function addWorktree(main, branch) {
  assertCycleBranch(branch);
  const base = defaultBranch(main);
  if (!base) throw new Error('no default branch: neither origin/HEAD nor a local main or master');
  const target = worktreePath(main, branch);
  if (!isIgnored(main, target)) {
    const exclude = path.join(commonDir(main), 'info', 'exclude');
    const current = existsSync(exclude) ? readFileSync(exclude, 'utf8') : '';
    const separator = current === '' || current.endsWith('\n') ? '' : '\n';
    mkdirSync(path.dirname(exclude), { recursive: true });
    appendFileSync(exclude, `${separator}${EXCLUDE_LINE}\n`);
  }
  git(['-c', 'core.longpaths=true', 'worktree', 'add', target, '-b', branch, base], main);
  return target;
}

function isWithin(inner, outer) {
  const relative = path.relative(path.resolve(outer), path.resolve(inner));
  return relative === '' || (!relative.startsWith('..') && !path.isAbsolute(relative));
}

function branchExists(main, branch) {
  try {
    git(['rev-parse', '--verify', '--quiet', `refs/heads/${branch}`], main);
    return true;
  } catch {
    return false;
  }
}

/**
 * Removes `branch` and its worktree, uncommitted files included. Windows keeps a process's
 * working directory from being deleted, so a caller standing in the worktree is refused, and a
 * folder git leaves behind is deleted.
 */
export function removeWorktree(main, branch, cwd) {
  assertCycleBranch(branch);
  const target = worktreePath(main, branch);
  if (isWithin(cwd, target)) return { removed: false, target };
  if (existsSync(target)) {
    try {
      git(['worktree', 'remove', '--force', target], main);
    } catch {
      // The folder is deleted below, and prune drops the worktree's record.
    }
    rmSync(target, { recursive: true, force: true });
  }
  git(['worktree', 'prune'], main);
  if (branchExists(main, branch)) git(['branch', '-D', branch], main);
  return { removed: true, target };
}
