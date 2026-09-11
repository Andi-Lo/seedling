// Seedling's, overwritten on every apply -- local edits are lost. Project changes go to .claude/hooks/lib/quality-gate-steps.mjs.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const CACHE_PATH_SEGMENTS = ['.seed', '.gate-cache.json'];

function git(args, cwd) {
  return execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
}

// A GATE_STEPS entry opts into skip-when-unchanged via `skipIfUnchanged: true`
// (quality-gate-steps.mjs); this is what "unchanged" means -- HEAD plus a hash of the full
// working-tree status, so any committed or uncommitted change anywhere invalidates it. Returns
// null (the executor's signal to never skip) on any git error, including running outside a git
// worktree entirely -- e.g. consumer-test-suite.test.mjs's no-.git sandbox.
export function computeTreeSignature(cwd) {
  try {
    const head = git(['rev-parse', 'HEAD'], cwd).trim();
    const status = git(['status', '--porcelain', '--untracked-files=all'], cwd);
    return `${head}:${createHash('sha256').update(status).digest('hex')}`;
  } catch {
    return null;
  }
}

function cachePath(cwd) {
  return path.join(cwd, ...CACHE_PATH_SEGMENTS);
}

export function readCachedSignature(cwd, stepName) {
  try {
    const cache = JSON.parse(readFileSync(cachePath(cwd), 'utf8'));
    return cache[stepName] ?? null;
  } catch {
    return null;
  }
}

// Best-effort: a failed write just means the next turn re-runs the step instead of skipping it,
// never a failure of the gate itself.
export function writeCachedSignature(cwd, stepName, signature) {
  try {
    let cache = {};
    try {
      cache = JSON.parse(readFileSync(cachePath(cwd), 'utf8'));
    } catch {
      cache = {};
    }
    cache[stepName] = signature;
    mkdirSync(path.dirname(cachePath(cwd)), { recursive: true });
    writeFileSync(cachePath(cwd), JSON.stringify(cache) + '\n');
  } catch {
    // See comment above.
  }
}
