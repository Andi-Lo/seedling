/* eslint-disable */
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { repoRoot } from '../tracker/git.mjs';

export const HANDED_OFF = 'SEED_HOOK_HANDED_OFF';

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

export function resolveHookCheckout({
  moduleDir,
  projectDir,
  incomingCwd,
  fallbackCheckout = process.cwd(),
  env = process.env,
}) {
  const explicit = projectDir ? (repoRoot(projectDir) ?? projectDir) : null;
  const loaderCheckout = explicit ?? repoRoot(moduleDir) ?? fallbackCheckout;
  const checkout = env[HANDED_OFF]
    ? (repoRoot(moduleDir) ?? loaderCheckout)
    : hookCheckout(incomingCwd, loaderCheckout);
  return { loaderCheckout, checkout };
}

/**
 * Re-executes `command` from `checkout`'s own bundle when `checkout` is a trusted worktree
 * holding a different `seed.mjs`. Returns `true` if handed off (stdout and `exitCode` written).
 */
export function handOffToWorktree({
  checkout,
  bundleEntry,
  runningEntry,
  command,
  eventName,
  payload,
  defaultOutput = '',
  env = process.env,
}) {
  const handOffEntry = path.join(checkout, bundleEntry);
  if (env[HANDED_OFF] || handOffEntry === runningEntry || !existsSync(handOffEntry)) {
    return false;
  }
  const result = spawnSync(process.execPath, [handOffEntry, command, eventName], {
    input: JSON.stringify(payload),
    encoding: 'utf8',
    env: { ...env, [HANDED_OFF]: '1' },
    stdio: ['pipe', 'pipe', 'inherit'],
  });
  process.stdout.write(result.stdout || defaultOutput);
  process.exitCode = result.status ?? (defaultOutput ? 0 : 1);
  return true;
}
