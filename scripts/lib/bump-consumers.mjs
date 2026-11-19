// Plans and runs consumer bumps; see .seed/issues/consumer-bump/spec.md.
import { execFileSync, execSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { git, defaultBranch, listWorktrees } from './reap.mjs';
import { isWorkingTreeClean, parseVersionTag } from './release.mjs';

const CONSUMER_LIST = 'consumers.json';
const CONSUMER_LIST_EXAMPLE = 'consumers.example.json';
const HOST_BUNDLES = {
  claude: '.claude/skills/seed',
  pi: '.pi/skills/seed',
};
const PIN = /(github:Andi-Lo\/seedling#)([^\s"]+)/;
const SEED_SYNC_LINE = /("seed:sync"\s*:\s*")([^"]*)(")/;
const REPORT_OUTCOMES = ['wrote', 'created', 'removed'];
const BYTE_ORDER_MARK = new RegExp(`^${String.fromCharCode(0xfeff)}`);

// The main checkout owns the gitignored list, so every worktree of seedling reads the same one.
export function mainCheckout(cwd) {
  const commonDir = git(['rev-parse', '--path-format=absolute', '--git-common-dir'], cwd).trim();
  return path.dirname(commonDir);
}

/**
 * Reads consumers.json from seedling's main checkout. Returns `{ paths, hint: null }`, or
 * `{ paths: [], hint }` when the file is missing or lists nothing. Throws on malformed JSON.
 */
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

// Returns `{ text, hosts }` -- package.json with only the ref after `github:Andi-Lo/seedling#`
// in `seed:sync` replaced, and the Hosts the script's flags name -- or null when no `seed:sync`
// script carries a seedling pin.
function rewriteSeedSyncPin(packageJson, tag) {
  const line = SEED_SYNC_LINE.exec(packageJson);
  if (!line || !PIN.test(line[2])) return null;
  const script = line[2].replace(PIN, `$1${tag}`);
  const text =
    packageJson.slice(0, line.index) +
    line[1] +
    script +
    line[3] +
    packageJson.slice(line.index + line[0].length);
  const hosts = Object.keys(HOST_BUNDLES).filter((host) =>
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
function installedState(checkout, ref) {
  const versions = {};
  for (const [host, bundle] of Object.entries(HOST_BUNDLES)) {
    const content = showAt(checkout, ref, `${bundle}/VERSION`);
    if (content !== null) versions[host] = content.trim();
  }
  const packageJson = showAt(checkout, ref, 'package.json');
  let v4 = false;
  if (packageJson !== null) {
    let pkg;
    try {
      // npm accepts a byte-order mark that JSON.parse rejects.
      pkg = JSON.parse(packageJson.replace(BYTE_ORDER_MARK, ''));
    } catch {
      throw new Error(`package.json on ${ref} is not valid JSON`);
    }
    v4 = Boolean(pkg.dependencies?.seedling ?? pkg.devDependencies?.seedling);
  }
  return {
    versions,
    hosts: Object.keys(versions),
    version: versions.claude ?? versions.pi ?? null,
    packageJson,
    v4: v4 && Object.keys(versions).length === 0,
  };
}

/** Counts sync's report lines by outcome: `{ wrote, created, removed }`. */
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
  const entry = Object.values(HOST_BUNDLES)
    .map((bundle) => path.join(worktree, bundle, 'scripts/seed.mjs'))
    .find((file) => existsSync(file));
  if (!entry) return null;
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

function byVersion(a, b) {
  const [x, y] = [parseVersionTag(a), parseVersionTag(b)];
  return x.major - y.major || x.minor - y.minor || x.patch - y.patch;
}

function fastForwardBlocker(checkout, plan, tag) {
  const installed = plan.installed.version;
  if (parseVersionTag(tag).major > (parseVersionTag(installed)?.major ?? 0)) {
    return `major release over ${installed}`;
  }
  const [main] = listWorktrees(checkout);
  if (main.branch !== plan.base) return `${plan.base} is not checked out in ${main.path}`;
  if (!isWorkingTreeClean(main.path)) return `${main.path} has uncommitted changes`;
  if (git(['rev-parse', plan.base], checkout).trim() !== plan.baseSha) {
    return `${plan.base} moved during the bump`;
  }
  return null;
}

// Where a bump that ran would stop short of the fast-forward: `{ status, reason }` or null.
function stopReason(checkout, plan, tag) {
  if (plan.missingHosts.length > 0) {
    const flags = plan.missingHosts.map((host) => `--${host}`).join(' ');
    return { status: 'pin-drift', reason: `seed:sync names ${flags} with no installed bundle` };
  }
  const blocker = fastForwardBlocker(checkout, plan, tag);
  return blocker ? { status: 'branch-left', reason: blocker } : null;
}

function outcome(status, warnings, extra = {}) {
  return { status, warnings, branch: null, ...extra };
}

// Everything decidable without touching the consumer: a `done` outcome when the bump stops
// before any branch exists, otherwise what the bump would run. Throws when the checkout has no
// bundle VERSION file or the tag is older than what is installed.
function planConsumer({ checkout, tag }) {
  const base = defaultBranch(checkout);
  const baseSha = git(['rev-parse', base], checkout).trim();
  const branch = `seedling/${tag}`;
  const installed = installedState(checkout, base);
  const warnings = olderBumpBranches(checkout, base, branch).map(
    (name) => `unmerged ${name} left alone`,
  );
  const plan = { base, baseSha, branch, installed, warnings, done: null };
  const done = (status, extra) => ({ ...plan, done: outcome(status, warnings, extra) });

  if (installed.v4) return done('needs-migrate', { reason: 'seedling v4 is installed' });
  if (installed.version === null) throw new Error('no seedling bundle VERSION file found');
  if (Object.values(installed.versions).every((version) => version === tag)) {
    return done('already-current');
  }
  const older = Object.values(installed.versions).find(
    (version) => parseVersionTag(version) && byVersion(tag, version) < 0,
  );
  if (older) throw new Error(`${tag} is older than the installed ${older}`);
  if (localBranchExists(checkout, branch)) {
    return done('branch-left', { reason: `${branch} already exists`, branch });
  }

  const pin = installed.packageJson && rewriteSeedSyncPin(installed.packageJson, tag);
  if (!pin && installed.packageJson && SEED_SYNC_LINE.test(installed.packageJson)) {
    warnings.push(
      'seed:sync has no github:Andi-Lo/seedling# pin; synced with npx, script unchanged',
    );
  }
  const missingHosts = pin ? pin.hosts.filter((host) => !installed.hosts.includes(host)) : [];
  return { ...plan, pin, missingHosts };
}

function describeDryRun(checkout, plan, tag) {
  if (plan.done) return formatSummaryLine(checkout, { ...plan.done, branch: null });
  const stop = stopReason(checkout, plan, tag);
  const via = plan.pin ? 'npm run seed:sync' : `npx with --${plan.installed.hosts.join(' --')}`;
  const result = stop ? `would stop at ${plan.branch}: ${stop.reason}` : 'would fast-forward';
  const warnings = plan.warnings.map((warning) => ` -- warning: ${warning}`).join('');
  return `${checkout}: ${plan.installed.version} -> ${tag} via ${via}, ${result}${warnings}`;
}

/** Returns one line per consumer saying what a bump would do; reads git state, changes nothing. */
export function planAll({ checkouts, tag }) {
  return checkouts.map((checkout) => {
    try {
      return describeDryRun(checkout, planConsumer({ checkout, tag }), tag);
    } catch (error) {
      return `${checkout}: failed -- ${failureReason(error)}`;
    }
  });
}

// Removing the temporary worktree must not hide the error that ended the bump.
function cleanUp(checkout, worktree, branch, committed, warnings) {
  try {
    git(['worktree', 'remove', '--force', worktree], checkout);
    // An uncommitted bump leaves an empty branch that would read as a held-back bump next run.
    if (!committed) git(['branch', '-D', branch], checkout);
  } catch (error) {
    warnings.push(`cleanup failed: ${failureReason(error)}`);
  }
}

/**
 * Brings one consumer checkout to `tag` and returns `{ status, reason, warnings, counts, branch }`.
 * Status is one of `merged`, `already-current`, `branch-left`, `pin-drift`, `needs-migrate`.
 * Throws when the checkout has no bundle VERSION file, the tag is older than what is installed,
 * or a git or sync step fails; `bumpAll` turns that into a `failed` outcome.
 * `fallbackSync(worktree, tag, hosts)` syncs a consumer with no `seed:sync` pin; tests replace
 * it, and by default it runs the README's `npx` command. `progress(message)` receives one line
 * as each step starts.
 */
export function bumpConsumer({
  checkout,
  tag,
  fallbackSync = defaultFallbackSync,
  progress = () => {},
}) {
  progress('reading the installed seedling version');
  const plan = planConsumer({ checkout, tag });
  if (plan.done) return plan.done;
  const { base, baseSha, branch, installed, warnings, pin } = plan;
  progress(`${installed.version} installed on ${base}`);

  progress(`creating ${branch} in a temporary worktree`);
  const worktree = mkdtempSync(path.join(tmpdir(), 'seedling-bump-'));
  rmSync(worktree, { recursive: true, force: true });
  git(['worktree', 'add', '-b', branch, worktree, baseSha], checkout);
  let output;
  let committed = false;
  try {
    if (pin) {
      progress('running npm run seed:sync -- fetches the release, can take a minute');
      writeFileSync(path.join(worktree, 'package.json'), pin.text);
      output = runShell('npm run seed:sync', worktree);
    } else {
      const flags = installed.hosts.map((host) => `--${host}`).join(' ');
      progress(`running npx seedling#${tag} sync ${flags} -- can take a minute`);
      output = fallbackSync(worktree, tag, installed.hosts);
    }
    const synced = countReport(output);
    progress(`synced: ${REPORT_OUTCOMES.map((key) => `${synced[key]} ${key}`).join(', ')}`);
    progress('validating the new bundle');
    const warning = validateWarning(worktree);
    if (warning) warnings.push(warning);
    progress(`committing "Bump seedling to ${tag}"`);
    git(['add', '-A'], worktree);
    git(['commit', '-m', `Bump seedling to ${tag}`], worktree);
    committed = true;
  } finally {
    cleanUp(checkout, worktree, branch, committed, warnings);
  }
  const counts = countReport(output);

  const stop = stopReason(checkout, plan, tag);
  if (stop) {
    progress(`leaving ${branch} unmerged: ${stop.reason}`);
    return outcome(stop.status, warnings, { reason: stop.reason, counts, branch });
  }

  progress(`fast-forwarding ${base}`);
  const [main] = listWorktrees(checkout);
  git(['merge', '--ff-only', branch], main.path);
  return outcome('merged', warnings, { counts, branch });
}

function localBranchExists(checkout, branch) {
  try {
    git(['rev-parse', '--verify', '--quiet', `refs/heads/${branch}`], checkout);
    return true;
  } catch {
    return false;
  }
}

/** One `<checkout>: <status> -- ...` line: the reason, the report counts, the branch, warnings. */
export function formatSummaryLine(checkout, result) {
  const parts = [`${checkout}: ${result.status}`];
  if (result.reason) parts.push(result.reason);
  if (result.counts) {
    parts.push(REPORT_OUTCOMES.map((key) => `${result.counts[key]} ${key}`).join(', '));
  }
  if (result.branch && result.status !== 'merged') parts.push(`on ${result.branch}`);
  for (const warning of result.warnings ?? []) parts.push(`warning: ${warning}`);
  return parts.join(' -- ');
}

// npm prints `npm warn` lines before its error, so the first stderr line rarely names the cause.
function failureReason(error) {
  const lines = (error.stderr?.toString() ?? '')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  const npmError = lines.find((line) => /^npm (error|ERR!)/.test(line));
  return npmError ?? lines.at(-1) ?? error.message.split('\n')[0];
}

// One consumer's failure is reported and the run moves on to the next. `onStart(checkout, index)`
// fires before each consumer and `onDone(outcome)` after it; `progress` goes to bumpConsumer.
export function bumpAll({
  checkouts,
  tag,
  fallbackSync,
  progress,
  onStart = () => {},
  onDone = () => {},
}) {
  return checkouts.map((checkout, index) => {
    onStart(checkout, index);
    let result;
    try {
      result = { checkout, ...bumpConsumer({ checkout, tag, fallbackSync, progress }) };
    } catch (error) {
      result = { checkout, status: 'failed', reason: failureReason(error), warnings: [] };
    }
    onDone(result);
    return result;
  });
}

// Reads the release tags `origin` holds, so no consumer is moved to an unpushed or mistyped ref.
// Returns `{ tag }`, or `{ error }` when origin is unreadable, the requested tag is not there, or
// none exists.
export function resolveTag(repoRoot, requested) {
  let listing;
  try {
    listing = git(['ls-remote', '--tags', '--refs', 'origin', 'v*'], repoRoot);
  } catch (error) {
    return { error: `could not read tags from origin: ${failureReason(error)}` };
  }
  const tags = listing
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
