// Seedling's, overwritten on every apply -- local edits are lost. Project changes go to CLAUDE.md.
// SessionStart: pure decision logic for whether the environment is ready to edit files in — the
// required Node version, whether dependencies actually resolve, and whether the tree they resolve
// against is the one this checkout's own branch declares. See .claude/hooks/session-start.mjs
// for the CLI wrapper, which injects the real probes and install-dependencies.mjs's installer.
// Deliberately dependency-free and with no import from scripts/lib/setup.mjs — see
// .claude/hooks/lib/paths.mjs's header comment for why .claude/hooks/ and other shipped bundles
// don't import across their boundary. That means meetsRequiredNodeVersion below is a second copy
// of scripts/lib/setup.mjs's own version of it; scripts/lib/node-version-parity.test.mjs is what
// keeps the two from silently drifting apart, the same way ticket-path-parity.test.mjs does for
// paths.mjs vs. seed-tracker.mjs.
import { readFileSync } from 'node:fs';
import path from 'node:path';

function parseMajorVersion(version) {
  const match = /^v?(\d+)/.exec(version);
  return match ? Number(match[1]) : null;
}

export function meetsRequiredNodeVersion(currentVersion, requiredVersion) {
  const current = parseMajorVersion(currentVersion);
  const required = parseMajorVersion(requiredVersion);
  if (current === null || required === null) return true;
  return current >= required;
}

function readFileOrNull(filePath) {
  try {
    return readFileSync(filePath, 'utf8');
  } catch {
    return null;
  }
}

function sameDirectory(a, b) {
  const [left, right] = [path.resolve(a), path.resolve(b)];
  if (process.platform === 'win32') return left.toLowerCase() === right.toLowerCase();
  return left === right;
}

function declaresWorkspaces(packageJsonText) {
  try {
    return Boolean(JSON.parse(packageJsonText)?.workspaces);
  } catch {
    return false;
  }
}

// An inherited tree is only wrong when the branch's declared dependencies can't match it: a
// workspaces repo's hoisted links are absolute paths into the owning checkout's own packages/, and
// a lockfile that differs from the owner's describes a tree that was never installed. A nested
// worktree in a single-package repo with a byte-identical lockfile resolves correctly against its
// parent's node_modules, and installing a second copy there would waste minutes for nothing.
function detectInheritedDependencies({ repoRoot, ownerRoot, readFile }) {
  if (!repoRoot || !ownerRoot || sameDirectory(repoRoot, ownerRoot)) return null;
  const ownerNodeModules = path.join(ownerRoot, 'node_modules');
  if (declaresWorkspaces(readFile(path.join(repoRoot, 'package.json')))) {
    return {
      ownerNodeModules,
      because: `this repo declares npm workspaces, whose links there point at ${ownerRoot}'s own packages rather than this worktree's`,
    };
  }
  const localLock = readFile(path.join(repoRoot, 'package-lock.json'));
  const ownerLock = readFile(path.join(ownerRoot, 'package-lock.json'));
  if (localLock !== ownerLock) {
    return {
      ownerNodeModules,
      because: "this branch's package-lock.json differs from the one that tree was installed from",
    };
  }
  return null;
}

// Decides whether the environment is ready, and repairs the one fault it can. Injections:
// - probeDependency(): imports a package format-and-index.mjs needs (prettier) from the hook's
//   own location — Node's real resolution, so a checkout with no node_modules fails honestly
//   instead of passing a `node_modules` existence check. Rejects when it doesn't resolve.
// - probeDependencyOwner(): the checkout whose node_modules that import resolved into. A nested
//   worktree with no node_modules of its own passes the probe against its parent's tree; when
//   the owner differs from repoRoot, detectInheritedDependencies decides whether that tree is
//   the one this branch declares.
// - readFile(path): file text, or null when unreadable. installDependencies({ cwd }): see
//   install-dependencies.mjs. announce(text): called before an install starts, since one can
//   take minutes.
// Returns { ok: true } when nothing needs saying, { ok: true, message } after a successful
// install, and { ok: false, message } naming `npm run setup` for every fault — including an
// install that failed or couldn't take the lock. Never throws.
export async function planSessionStart({
  nodeVersion,
  requiredNodeVersion,
  probeDependency,
  probeDependencyOwner = () => null,
  repoRoot = null,
  readFile = readFileOrNull,
  installDependencies = null,
  announce = () => {},
}) {
  const problems = [];

  if (requiredNodeVersion && !meetsRequiredNodeVersion(nodeVersion, requiredNodeVersion)) {
    problems.push(
      `Node ${requiredNodeVersion}+ is required; this session is running ${nodeVersion}.`,
    );
  }

  let inherited = null;
  try {
    await probeDependency();
    inherited = detectInheritedDependencies({
      repoRoot,
      ownerRoot: probeDependencyOwner(),
      readFile,
    });
  } catch {
    problems.push('Dependencies are not installed.');
  }

  if (inherited) {
    // Installing on top of a stale Node version would build the wrong tree, the same reason
    // `npm run setup` refuses to install before its own version check passes.
    const outcome =
      problems.length === 0 && installDependencies
        ? runInstall({ repoRoot, inherited, installDependencies, announce })
        : { ok: false, problem: `${describeInheritance(repoRoot, inherited)}.` };
    if (outcome.ok) return { ok: true, message: outcome.message };
    problems.push(outcome.problem);
  }

  if (problems.length === 0) return { ok: true };

  return {
    ok: false,
    message: `${problems.join(' ')} Run \`npm run setup\` before editing any files.`,
  };
}

function describeInheritance(repoRoot, inherited) {
  return `${repoRoot} resolves its dependencies from ${inherited.ownerNodeModules}, but ${inherited.because}`;
}

function runInstall({ repoRoot, inherited, installDependencies, announce }) {
  const situation = describeInheritance(repoRoot, inherited);
  announce(`${situation}. Running \`npm install\` in the worktree.`);
  let result;
  try {
    result = installDependencies({ cwd: repoRoot });
  } catch (error) {
    result = { ok: false, reason: 'failed', detail: error.message };
  }
  if (result.ok) {
    return {
      ok: true,
      message: `Installed dependencies in ${repoRoot}, which was resolving them from ${inherited.ownerNodeModules}; ${inherited.because}.`,
    };
  }
  if (result.reason === 'lock-held') {
    return {
      ok: false,
      problem: `${situation}; another session is already running \`npm install\` there.`,
    };
  }
  const detail = result.detail ? `: ${result.detail}` : '';
  return {
    ok: false,
    problem: `${situation}, and \`npm install\` in the worktree failed${detail}.`,
  };
}

// The checkout whose node_modules a resolved module path came from — everything before the first
// `node_modules` segment, which also covers pnpm's nested `.pnpm/<pkg>/node_modules/` layout.
// Returns null for a path with no `node_modules` segment (or no path at all).
export function dependencyOwnerRoot(resolvedPath) {
  if (!resolvedPath) return null;
  const segments = resolvedPath.replace(/\\/g, '/').split('/');
  const index = segments.indexOf('node_modules');
  if (index < 1) return null;
  return path.resolve(segments.slice(0, index).join('/'));
}
