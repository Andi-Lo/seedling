// `npm run bump-consumers` -- brings each consumer checkout listed in consumers.json to a seedling
// release tag on a local `seedling/<tag>` branch and fast-forwards its default branch when that
// is safe. Never pushes. See .seed/issues/consumer-bump/spec.md.
import { execFileSync, execSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { git, defaultBranch, listWorktrees } from './reap.mjs';
import { isWorkingTreeClean, parseVersionTag } from './release.mjs';

export const CONSUMER_LIST = 'consumers.json';
export const CONSUMER_LIST_EXAMPLE = 'consumers.example.json';

const HOST_VERSION_FILES = {
  claude: '.claude/skills/seed/VERSION',
  pi: '.pi/skills/seed/VERSION',
};
const PIN = /(github:Andi-Lo\/seedling#)([^\s"]+)/;
const SEED_SYNC_LINE = /("seed:sync"\s*:\s*")([^"]*)(")/;
const REPORT_OUTCOMES = ['wrote', 'created', 'removed'];

// The main checkout owns the gitignored list, so every worktree of seedling reads the same one.
export function mainCheckout(cwd) {
  const commonDir = git(['rev-parse', '--path-format=absolute', '--git-common-dir'], cwd).trim();
  return path.dirname(commonDir);
}

export function readConsumerList(cwd) {
  const root = mainCheckout(cwd);
  const file = path.join(root, CONSUMER_LIST);
  const paths = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : [];
  if (!Array.isArray(paths) || paths.length === 0) {
    return {
      paths: [],
      hint:
        `No consumers listed. Copy ${CONSUMER_LIST_EXAMPLE} to ${CONSUMER_LIST} in ${root} ` +
        'and add the absolute path of each consumer checkout.',
    };
  }
  return { paths, hint: null };
}

// Rewrites only the ref after `github:Andi-Lo/seedling#` inside the `seed:sync` script, leaving
// every other byte of package.json as it was. Returns null when there is no such script.
export function rewriteSeedSyncPin(packageJson, tag) {
  const line = SEED_SYNC_LINE.exec(packageJson);
  if (!line || !PIN.test(line[2])) return null;
  const script = line[2].replace(PIN, `$1${tag}`);
  const text =
    packageJson.slice(0, line.index) +
    line[1] +
    script +
    line[3] +
    packageJson.slice(line.index + line[0].length);
  const hosts = Object.keys(HOST_VERSION_FILES).filter((host) =>
    script.split(/\s+/).includes(`--${host}`),
  );
  return { text, hosts };
}

function showAt(checkout, ref, file) {
  try {
    return git(['show', `${ref}:${file}`], checkout);
  } catch {
    return null;
  }
}

// The bundle's VERSION files record what each Host has installed; package.json only says how
// the consumer updates.
export function installedState(checkout, ref) {
  const versions = {};
  for (const [host, file] of Object.entries(HOST_VERSION_FILES)) {
    const content = showAt(checkout, ref, file);
    if (content !== null) versions[host] = content.trim();
  }
  const packageJson = showAt(checkout, ref, 'package.json');
  let v4 = false;
  if (packageJson !== null) {
    let pkg;
    try {
      // npm accepts a byte-order mark that JSON.parse rejects.
      pkg = JSON.parse(packageJson.replace(/^﻿/, ''));
    } catch {
      throw new Error(`package.json on ${ref} is not valid JSON`);
    }
    v4 = Boolean(pkg.dependencies?.seedling ?? pkg.devDependencies?.seedling);
  }
  return {
    hosts: Object.keys(versions),
    version: versions.claude ?? versions.pi ?? null,
    packageJson,
    v4: v4 && Object.keys(versions).length === 0,
  };
}

export function countReport(output) {
  const counts = Object.fromEntries(REPORT_OUTCOMES.map((outcome) => [outcome, 0]));
  for (const line of output.split(/\r?\n/)) {
    const outcome = line.split(/\s+/)[0];
    if (outcome in counts) counts[outcome] += 1;
  }
  return counts;
}

function olderBumpBranches(checkout, base, branch) {
  return git(['for-each-ref', '--format=%(refname:short)', 'refs/heads/seedling/'], checkout)
    .split('\n')
    .map((line) => line.trim())
    .filter((name) => name && name !== branch)
    .filter((name) => {
      try {
        git(['merge-base', '--is-ancestor', name, base], checkout);
        return false;
      } catch {
        return true;
      }
    });
}

function runShell(command, cwd) {
  return execSync(command, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
}

function defaultFallbackSync(worktree, tag, hosts) {
  const flags = hosts.map((host) => `--${host}`).join(' ');
  return runShell(`npx -y github:Andi-Lo/seedling#${tag} sync ${flags}`, worktree);
}

// A failing `validate` is a warning: the consumer's own gate would block on it at its next turn.
function validateWarning(worktree) {
  const entry = path.join(worktree, '.claude/skills/seed/scripts/seed.mjs');
  if (!existsSync(entry)) return null;
  try {
    execFileSync(process.execPath, [entry, 'validate'], {
      cwd: worktree,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    return null;
  } catch (error) {
    const output = `${error.stdout ?? ''}${error.stderr ?? ''}`.trim();
    return `validate fails with the new bundle: ${output.split('\n')[0]}`;
  }
}

function fastForwardBlocker(checkout, base, baseSha, tag, installed) {
  if (parseVersionTag(tag).major > (parseVersionTag(installed)?.major ?? 0)) {
    return `major release over ${installed}`;
  }
  const [main] = listWorktrees(checkout);
  if (main.branch !== base) return `${base} is not checked out in ${main.path}`;
  if (!isWorkingTreeClean(main.path)) return `${main.path} has uncommitted changes`;
  if (git(['rev-parse', base], checkout).trim() !== baseSha) return `${base} moved during the bump`;
  return null;
}

// Everything decidable without touching the consumer: a `done` outcome when the bump stops
// before any branch exists, otherwise what the bump would run and where it would stop.
export function planConsumer({ checkout, tag }) {
  const base = defaultBranch(checkout);
  const baseSha = git(['rev-parse', base], checkout).trim();
  const branch = `seedling/${tag}`;
  const installed = installedState(checkout, base);
  const warnings = olderBumpBranches(checkout, base, branch).map(
    (name) => `unmerged ${name} left alone`,
  );
  const plan = { base, baseSha, branch, installed, warnings };
  const done = (status, extra = {}) => ({
    ...plan,
    done: { status, warnings, branch: null, ...extra },
  });

  if (installed.v4) return done('needs-migrate', { reason: 'seedling v4 is installed' });
  if (installed.version === null) throw new Error('no seedling bundle VERSION file found');
  if (installed.version === tag) return done('already-current');
  if (localBranchExists(checkout, branch)) {
    return done('branch-left', { reason: `${branch} already exists`, branch });
  }

  const pin = installed.packageJson && rewriteSeedSyncPin(installed.packageJson, tag);
  const missingHosts = pin ? pin.hosts.filter((host) => !installed.hosts.includes(host)) : [];
  return { ...plan, pin, missingHosts, done: null };
}

function pinDriftReason(missingHosts) {
  if (missingHosts.length === 0) return null;
  return `seed:sync names ${missingHosts.map((h) => `--${h}`).join(' ')} with no installed bundle`;
}

export function formatDryRunLine(checkout, plan, tag) {
  if (plan.done) return formatSummaryLine(checkout, { ...plan.done, branch: null });
  const drift = pinDriftReason(plan.missingHosts);
  const blocker =
    drift ?? fastForwardBlocker(checkout, plan.base, plan.baseSha, tag, plan.installed.version);
  const via = plan.pin ? 'npm run seed:sync' : `npx with --${plan.installed.hosts.join(' --')}`;
  const outcome = blocker ? `would stop at ${plan.branch}: ${blocker}` : 'would fast-forward';
  const warnings = plan.warnings.map((warning) => ` -- warning: ${warning}`).join('');
  return `${checkout}: ${plan.installed.version} -> ${tag} via ${via}, ${outcome}${warnings}`;
}

// A dry run reads each consumer and prints what a bump would do, touching nothing.
export function planAll({ checkouts, tag }) {
  return checkouts.map((checkout) => {
    try {
      return formatDryRunLine(checkout, planConsumer({ checkout, tag }), tag);
    } catch (error) {
      return `${checkout}: failed -- ${error.message.split('\n')[0]}`;
    }
  });
}

/**
 * Brings one consumer checkout to `tag` and returns `{ status, reason, warnings, counts, branch }`.
 * Status is one of `merged`, `already-current`, `branch-left`, `pin-drift`, `needs-migrate`.
 * `fallbackSync(worktree, tag, hosts)` syncs a consumer with no `seed:sync` script; tests replace
 * it, and by default it runs the README's `npx` command.
 */
export function bumpConsumer({ checkout, tag, fallbackSync = defaultFallbackSync }) {
  const plan = planConsumer({ checkout, tag });
  if (plan.done) return plan.done;
  const { base, baseSha, branch, installed, warnings, pin, missingHosts } = plan;
  const result = (status, extra = {}) => ({ status, warnings, branch: null, ...extra });

  const worktree = mkdtempSync(path.join(tmpdir(), 'seedling-bump-'));
  rmSync(worktree, { recursive: true, force: true });
  git(['worktree', 'add', '-b', branch, worktree, baseSha], checkout);
  let output;
  let committed = false;
  try {
    if (pin) {
      writeFileSync(path.join(worktree, 'package.json'), pin.text);
      output = runShell('npm run seed:sync', worktree);
    } else {
      output = fallbackSync(worktree, tag, installed.hosts);
    }
    const warning = validateWarning(worktree);
    if (warning) warnings.push(warning);
    git(['add', '-A'], worktree);
    git(['commit', '-m', `Bump seedling to ${tag}`], worktree);
    committed = true;
  } finally {
    git(['worktree', 'remove', '--force', worktree], checkout);
    // An uncommitted bump leaves an empty branch that would read as a held-back bump next run.
    if (!committed) git(['branch', '-D', branch], checkout);
  }
  const counts = countReport(output);

  const drift = pinDriftReason(missingHosts);
  if (drift) return result('pin-drift', { reason: drift, counts, branch });
  const blocker = fastForwardBlocker(checkout, base, baseSha, tag, installed.version);
  if (blocker) return result('branch-left', { reason: blocker, counts, branch });

  const [main] = listWorktrees(checkout);
  git(['merge', '--ff-only', branch], main.path);
  return result('merged', { counts, branch });
}

function localBranchExists(checkout, branch) {
  try {
    git(['rev-parse', '--verify', '--quiet', `refs/heads/${branch}`], checkout);
    return true;
  } catch {
    return false;
  }
}

export function formatSummaryLine(checkout, outcome) {
  const parts = [`${checkout}: ${outcome.status}`];
  if (outcome.reason) parts.push(outcome.reason);
  if (outcome.counts) {
    parts.push(REPORT_OUTCOMES.map((key) => `${outcome.counts[key]} ${key}`).join(', '));
  }
  if (outcome.branch && outcome.status !== 'merged') parts.push(`on ${outcome.branch}`);
  for (const warning of outcome.warnings ?? []) parts.push(`warning: ${warning}`);
  return parts.join(' -- ');
}

// One consumer's failure is reported and the run moves on to the next.
export function bumpAll({ checkouts, tag, fallbackSync }) {
  return checkouts.map((checkout) => {
    try {
      return { checkout, ...bumpConsumer({ checkout, tag, fallbackSync }) };
    } catch (error) {
      const reason = (error.stderr?.toString().trim() || error.message).split('\n')[0];
      return { checkout, status: 'failed', reason, warnings: [] };
    }
  });
}

function byVersion(a, b) {
  const [x, y] = [parseVersionTag(a), parseVersionTag(b)];
  return x.major - y.major || x.minor - y.minor || x.patch - y.patch;
}

// Reads the release tags `origin` holds, so no consumer is moved to an unpushed or mistyped ref.
// Returns `{ tag }`, or `{ error }` when the requested tag is not on origin or none exists.
export function resolveTag(repoRoot, requested) {
  const tags = git(['ls-remote', '--tags', '--refs', 'origin', 'v*'], repoRoot)
    .split('\n')
    .map((line) => line.trim().split('refs/tags/')[1])
    .filter((tag) => tag && parseVersionTag(tag))
    .sort(byVersion);
  if (requested) {
    return tags.includes(requested)
      ? { tag: requested }
      : { error: `${requested} is not a tag on origin; push it first.` };
  }
  return tags.length > 0 ? { tag: tags.at(-1) } : { error: 'origin has no vX.Y.Z tag.' };
}
