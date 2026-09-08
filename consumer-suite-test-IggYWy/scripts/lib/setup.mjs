// Pure logic for `scripts/setup.mjs` (`npm run setup`): the Node-version gate and the install
// steps it runs. Split out so both can be unit tested without actually spawning `npm install` or
// depending on the real `process.version`/`.nvmrc` of the machine running the tests.
import { spawnSync as defaultSpawnSync } from 'node:child_process';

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
