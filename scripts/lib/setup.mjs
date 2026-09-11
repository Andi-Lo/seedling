// Seedling's, overwritten on every apply -- local edits are lost. Project changes go to scripts/setup-steps.mjs.
// Pure logic for `scripts/setup.mjs` (`npm run setup`): the Node-version gate, the install steps
// it runs, and the seam that appends the consumer's own `SETUP_STEPS` (scripts/setup-steps.mjs,
// the `GATE_STEPS` pattern — see that file's header and dist-manifest.mjs) after them. Split out
// so all of it can be unit tested without actually spawning `npm install`, importing a real
// consumer module, or depending on the real `process.version`/`.nvmrc` of the machine running
// the tests.
import { spawnSync as defaultSpawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import { repoRoot as defaultRepoRoot } from '../../.seed/scripts/lib/seed-git.mjs';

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
// (scripts/setup-steps.mjs's `SETUP_STEPS`, already loaded by `loadConsumerSteps`), in that
// order — see .seed/issues/consumer-ownership/spec.md's Seams section. `scripts/setup.mjs` just
// runs what this returns; it never assembles the order itself.
export function setupSteps(repoRoot, { consumerSteps = [] } = {}) {
  return [...installSteps(repoRoot), ...consumerSteps];
}

export function runSteps(steps, { spawnSync = defaultSpawnSync } = {}) {
  for (const step of steps) {
    console.log(`${step.label}...`);
    // `shell: true` is needed on Windows, where `npm` resolves to a `.cmd` shim Node can't
    // spawn directly (see .claude/hooks/format-and-index.mjs's own comment on the same
    // constraint). ADR 0002 rejects `shell: true` for hook scripts specifically because a hook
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

// Where the consumer's own `SETUP_STEPS` module lives, relative to their repo root — resolved
// from the *working directory*, the way the tracker scripts under .seed/scripts already resolve
// theirs (`repoRoot`, reused from .seed/scripts/lib/seed-git.mjs rather than reimplemented —
// .seed/ ships as an independently copyable bundle and may not import scripts/, but the reverse
// is fine), not from `import.meta.url`. Resolving from the script's own file location breaks the
// moment harness-node-modules relocates `setup.mjs` into `node_modules/seedling`; the working
// directory is still the consumer's tree either way. Falls back to `cwd` itself when git can't
// answer (e.g. outside a repo, where `repoRoot` returns `null`), so a caller always gets a path
// rather than a thrown error here.
export function resolveConsumerRoot(cwd, { repoRoot = defaultRepoRoot } = {}) {
  return repoRoot(cwd) ?? cwd;
}

// Dynamically imports the consumer's `scripts/setup-steps.mjs` and returns its `SETUP_STEPS`
// list. A missing file, an import error, or a module that doesn't export an array are all the
// same failure from setup's point of view: `{ ok: false, steps: [] }`, with one line reported
// naming the path setup looked for. The caller decides what a failure means for the exit code;
// this function's only job is to degrade loudly and hand back an empty list either way, so
// seedling's own steps are never blocked by a broken consumer seam.
export async function loadConsumerSteps(
  consumerRoot,
  {
    importModule = (specifier) => import(specifier),
    reportError = (message) => console.error(message),
  } = {},
) {
  const modulePath = path.join(consumerRoot, 'scripts', 'setup-steps.mjs');
  try {
    const loaded = await importModule(pathToFileURL(modulePath).href);
    if (!Array.isArray(loaded.SETUP_STEPS)) {
      throw new Error('does not export a SETUP_STEPS array');
    }
    return { ok: true, steps: loaded.SETUP_STEPS };
  } catch (error) {
    reportError(`Could not load consumer setup steps from ${modulePath}: ${error.message}`);
    return { ok: false, steps: [] };
  }
}
