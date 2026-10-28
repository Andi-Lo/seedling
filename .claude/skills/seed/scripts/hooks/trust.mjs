/* eslint-disable */
import { execFileSync } from 'node:child_process';
import { repoRoot } from '../tracker/git.mjs';

function gitCommonDir(dir) {
  try {
    return execFileSync('git', ['rev-parse', '--path-format=absolute', '--git-common-dir'], {
      cwd: dir,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
  } catch {
    return null;
  }
}

// The checkout a hook acts on. A worktree of the loading project's own repository is trusted, so
// a worktree session runs its own bundle; any other directory, another repository's included, falls
// back to the loading project, whose bundle is the code the session already trusts.
export function hookCheckout(payloadCwd, loaderCheckout) {
  const target = payloadCwd ? repoRoot(payloadCwd) : null;
  if (!target) return loaderCheckout;
  const sameRepository = gitCommonDir(target) === gitCommonDir(loaderCheckout);
  return sameRepository ? target : loaderCheckout;
}
