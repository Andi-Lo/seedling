// Seedling's, overwritten on every apply -- local edits are lost. Project changes go to .claude/hooks/lib/quality-gate-steps.mjs.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const CACHE_PATH_SEGMENTS = ['.seed', '.local', 'gate-cache.json'];

function git(args, cwd) {
  return execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
}

// "Unchanged" means the same HEAD SHA and working-tree status -- any commit or edit anywhere
// invalidates it. Returns null on any git failure (no `.git`, git not on PATH); the executor
// treats null as "never skip".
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

export function writeCachedSignature(cwd, stepName, signature) {
  let cache;
  try {
    cache = JSON.parse(readFileSync(cachePath(cwd), 'utf8'));
  } catch {
    cache = {};
  }
  cache[stepName] = signature;
  try {
    const localDir = path.dirname(cachePath(cwd));
    mkdirSync(localDir, { recursive: true });
    if (!existsSync(path.join(localDir, '.gitignore')))
      writeFileSync(path.join(localDir, '.gitignore'), '*\n');
    writeFileSync(cachePath(cwd), JSON.stringify(cache) + '\n');
  } catch {
    // A failed write just re-runs the step next turn instead of skipping it.
  }
}
