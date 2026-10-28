// Seedling's, overwritten on every apply -- local edits are lost. Project changes go to .seed/config.json.
// Pure logic for `scripts/setup.mjs` (`npm run setup`): the Node-version gate, the install steps
// it runs, and the seam that appends the consumer's own steps (`setup.steps` in .seed/config.json)
// after them. Split out so all of it can be unit tested without spawning `npm install`, reading a
// real consumer file, or depending on the real `process.version`/`.nvmrc` of the machine running
// the tests.
import { execFileSync, spawnSync as defaultSpawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';

function parseMajorVersion(version) {
  const match = /^v?(\d+)/.exec(version);
  if (!match) throw new Error(`Could not parse a major version from "${version}"`);
  return Number(match[1]);
}

export function meetsRequiredNodeVersion(currentVersion, requiredVersion) {
  return parseMajorVersion(currentVersion) >= parseMajorVersion(requiredVersion);
}

// Windows' nvm (coreybutler/nvm-windows) is a different tool from POSIX nvm.sh with a slightly
// different CLI surface for install location, so it gets its own line even though the two
// `nvm install`/`nvm use` invocations below happen to read identically.
export function nodeUpgradeGuidance(platform, requiredVersion, currentVersion) {
  const major = parseMajorVersion(requiredVersion);
  const found = currentVersion ? ` Found ${currentVersion}.` : '';
  if (platform === 'windows') {
    return (
      `Node ${major}+ is required.${found} Install it via nvm-windows ` +
      `(https://github.com/coreybutler/nvm-windows):\n  nvm install ${major}\n  nvm use ${major}`
    );
  }
  return `Node ${major}+ is required.${found} Install it via nvm (https://github.com/nvm-sh/nvm):\n  nvm install ${major}\n  nvm use ${major}`;
}

export function detectPlatform(processPlatform) {
  return processPlatform === 'win32' ? 'windows' : 'posix';
}

export function installSteps(repoRoot) {
  return [{ label: 'Installing dependencies', command: 'npm', args: ['install'], cwd: repoRoot }];
}

// The full ordered run: seedling's own install steps first, then the consumer's
// (`setup.steps` from .seed/config.json, already loaded by `loadConsumerSteps`), in that
// order — see .seed/issues/consumer-ownership/spec.md's Seams section. `scripts/setup.mjs` just
// runs what this returns; it never assembles the order itself.
export function setupSteps(repoRoot, { consumerSteps = [] } = {}) {
  return [...installSteps(repoRoot), ...consumerSteps];
}

export function runSteps(steps, { spawnSync = defaultSpawnSync } = {}) {
  for (const step of steps) {
    console.log(`${step.label}...`);
    // `shell: true` is needed on Windows, where `npm` resolves to a `.cmd` shim Node can't
    // spawn directly. ADR 0002 rejects `shell: true` for hook scripts specifically because a hook
    // shells out with an attacker-influenceable file path; `installSteps` above only ever
    // produces the fixed `npm install` invocation, never a value derived from tool input, so
    // there is no equivalent injection surface here.
    const result = spawnSync(step.command, step.args, {
      cwd: step.cwd,
      stdio: 'inherit',
      shell: true,
    });
    if (result.status !== 0) {
      throw new Error(`${step.label} failed (exit code ${result.status})`);
    }
  }
}

function defaultRepoRoot(cwd) {
  try {
    return execFileSync('git', ['rev-parse', '--show-toplevel'], {
      cwd,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
  } catch {
    return null;
  }
}

// Resolves from the working directory, never from
// import.meta.url -- that breaks once harness-node-modules relocates this file into
// node_modules/seedling, while the working directory is still the consumer's tree either way.
// Falls back to cwd when repoRoot returns null (outside a git repo).
export function resolveConsumerRoot(cwd, { repoRoot = defaultRepoRoot } = {}) {
  return repoRoot(cwd) ?? cwd;
}

// Reads the consumer's own setup steps from `setup.steps` in .seed/config.json. A missing file or
// key means none; unreadable JSON or a non-array is a failure reported by path, and setup still
// runs seedling's own steps.
export async function loadConsumerSteps(
  consumerRoot,
  {
    readFile = (filePath) => readFileSync(filePath, 'utf8'),
    reportError = (message) => console.error(message),
  } = {},
) {
  const configPath = path.join(consumerRoot, '.seed', 'config.json');
  let raw;
  try {
    raw = readFile(configPath);
  } catch {
    return { ok: true, steps: [] };
  }
  try {
    const steps = JSON.parse(raw)?.setup?.steps ?? [];
    if (!Array.isArray(steps)) throw new Error('setup.steps is not an array');
    return { ok: true, steps };
  } catch (error) {
    reportError(`Could not load consumer setup steps from ${configPath}: ${error.message}`);
    return { ok: false, steps: [] };
  }
}
