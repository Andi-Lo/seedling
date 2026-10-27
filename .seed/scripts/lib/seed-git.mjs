// Seedling's, overwritten on every apply -- local edits are lost. Project changes go to CLAUDE.md.
// Git plumbing for `seed-close.mjs`: staging, committing, and the one commit-message shape this
// repo's closures use. Every call takes an explicit `cwd` (the repo root) so pathspecs mean the
// same thing no matter which directory the command was invoked from.
import { execFileSync } from 'node:child_process';

export function git(args, cwd) {
  return execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
}

export function repoRoot(cwd) {
  try {
    return git(['rev-parse', '--show-toplevel'], cwd).trim();
  } catch {
    return null;
  }
}

// Duplicated from scripts/lib/reap.mjs for the same bundle-boundary reason as listWorktrees below.
export function defaultBranch(cwd) {
  try {
    const ref = git(['symbolic-ref', '--short', 'refs/remotes/origin/HEAD'], cwd).trim();
    return ref.replace(/^origin\//, '');
  } catch {
    // No origin/HEAD: fall back to the conventional local names below.
  }
  const branches = git(['for-each-ref', '--format=%(refname:short)', 'refs/heads/'], cwd)
    .split('\n')
    .map((line) => line.trim());
  if (branches.includes('main')) return 'main';
  if (branches.includes('master')) return 'master';
  return null;
}

// `git worktree list --porcelain` prints one blank-line-separated stanza per worktree, each a
// `key value` line per field; the first stanza is always the main worktree. Duplicated from
// scripts/lib/reap.mjs rather than imported — `.seed/` ships as an independently copyable bundle
// (see .seed/agents/docs/issue-tracker.md's opening line), and scripts/ does not, so the two can't share
// an import across that boundary any more than seed-session.mjs and foreign-claim.mjs can.
export function listWorktrees(cwd) {
  const output = git(['worktree', 'list', '--porcelain'], cwd);
  const entries = [];
  let current = null;
  for (const line of output.split('\n')) {
    if (line.startsWith('worktree ')) {
      current = { path: line.slice('worktree '.length) };
    } else if (line === '' && current) {
      entries.push(current);
      current = null;
    }
  }
  if (current) entries.push(current);
  return entries;
}

// Whether `cwd` sits in the repository's main worktree rather than one carved out for a batch of
// implementation work (see seed-start.mjs's claim-time refusal). Fails open (false, i.e. "not the
// main worktree") on any git error, matching repoRoot's own fallback, since refusing to claim is
// the wrong failure mode for "couldn't tell."
export function isMainWorktree(cwd) {
  try {
    const root = repoRoot(cwd);
    const [main] = listWorktrees(cwd);
    return Boolean(root) && main?.path === root;
  } catch {
    return false;
  }
}

// Whether git currently tracks this path (in the index, regardless of working-tree changes).
// Used before an untrack/re-track git operation whose command fails loudly if the path is
// already in the state being asked for (e.g. `git rm --cached` on an untracked path).
export function isTracked(cwd, filePath) {
  try {
    git(['ls-files', '--error-unmatch', '--', filePath], cwd);
    return true;
  } catch {
    return false;
  }
}

function stagedDeletions(cwd) {
  return new Set(
    git(['diff', '--cached', '--name-only', '--no-renames', '--diff-filter=D'], cwd)
      .split('\n')
      .filter(Boolean),
  );
}

// A path whose deletion is already staged (`git mv`, `git rm`, `git rm --cached`) is gone from
// the index, and from disk or ignored, so `git add` rejects it -- and the index already holds it.
export function stagePaths(cwd, paths) {
  const alreadyStaged = stagedDeletions(cwd);
  const pathsToAdd = paths.filter((filePath) => !alreadyStaged.has(filePath));
  if (pathsToAdd.length > 0) git(['add', '--', ...pathsToAdd], cwd);
}

// Repo-relative paths (forward slashes) for everything dirty — staged, unstaged, or untracked.
// `--no-renames` reports a rename as a plain delete+add pair rather than one `R  old -> new`
// line, since callers here only need "which paths changed," never which path became which.
// `--untracked-files=all` lists every file inside a wholly-untracked directory individually
// instead of collapsing it to one `?? dir/` line — without it, a brand-new directory's files
// are indistinguishable from each other to every exact-path check downstream (harness-hardening/
// 42: a ticket's own bookkeeping path can never match a collapsed directory string).
export function dirtyPaths(cwd) {
  return git(['status', '--porcelain', '--no-renames', '--untracked-files=all'], cwd)
    .split('\n')
    .filter(Boolean)
    .map((line) => line.slice(3));
}

// The `??` subset of dirtyPaths: files git has never been told to track. Kept separate from
// dirtyPaths itself (which also reports staged/unstaged changes to already-tracked files)
// because the cruft guard (see cruftPaths in seed-close.mjs) means to catch machine droppings
// `git add -A` would sweep in unasked, not a deliberate edit to a path someone chose to track.
export function untrackedPaths(cwd) {
  return git(['status', '--porcelain', '--no-renames', '--untracked-files=all'], cwd)
    .split('\n')
    .filter((line) => line.startsWith('??'))
    .map((line) => line.slice(3));
}

// Repo-relative paths currently in the index, read before the commit that would clear them —
// staging and committing are separate steps here specifically so a caller can capture this
// in between (see seed-close.mjs's close-report output).
export function stagedPaths(cwd) {
  return git(['diff', '--cached', '--name-only'], cwd).split('\n').filter(Boolean);
}

export function hasStagedChanges(cwd) {
  try {
    git(['diff', '--cached', '--quiet'], cwd);
    return false;
  } catch {
    return true;
  }
}

// Last-activity timestamp for a Feature: `git log -1 --format=%ct` scoped to a single path
// (directory-scoped, per tracker-lifecycle/03 — file mtimes were rejected, they don't survive
// a fresh clone/checkout). `%ct` is the committer-date unix timestamp of the most recent commit
// that touched `relativePath` — any commit, not just a `seed:close` one. Returns null when the
// path has no commit history yet (a brand-new, uncommitted Feature directory), matching
// `repoRoot`'s fail-open-to-null shape rather than throwing.
export function lastActivityTimestamp(cwd, relativePath) {
  try {
    const output = git(['log', '-1', '--format=%ct', '--', relativePath], cwd).trim();
    return output === '' ? null : Number(output);
  } catch {
    return null;
  }
}

export function commit(cwd, message) {
  git(['commit', '-m', message], cwd);
}

// The `Ticket:` trailer is the traceability half of the ritual: before it, no implementation
// commit in this repo named the ticket it closed.
export function buildCommitMessage({ subject, body, ticket }) {
  const parts = [subject.trim()];
  if (body && body.trim()) parts.push(body.trim());
  parts.push(`Ticket: ${ticket}`);
  return parts.join('\n\n') + '\n';
}
