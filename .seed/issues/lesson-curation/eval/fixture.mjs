// Builds one evaluation run's fixture under `dir`: `repo/`, a base repository holding the
// scenario and the bundle at a pinned ref, and `wt/`, a linked worktree on its own branch where
// the session works, since `seed.mjs start` refuses the main worktree.
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const EVAL_DIR = import.meta.dirname;
export const SOURCE_REPO = path.resolve(EVAL_DIR, '../../../..');

const LOG_PATH = '.seed/memory/log.jsonl';
const STATE_PATH = '.seed/memory/state.json';

// The velato digest held this lesson in this wording; no committed log carries it, so the till
// fixtures write it among seedling's own lessons.
export const SPECIMEN_ID = '7d3f2a9c-4b1e-4c8a-9f2d-6e5b8a1c3d40';
const SPECIMEN = {
  id: SPECIMEN_ID,
  ts: '2026-10-21T14:02:11.000Z',
  type: 'gotcha',
  feature: '*',
  tags: ['spec', 'acceptance-criteria'],
  content: 'Build every rule in the spec section an Issue points at, or stop and ask.',
};

const DISCOUNT_ISSUE = '.seed/issues/discount-codes/issues/01-apply-discount-codes-at-checkout.md';

export const SCENARIOS = {
  'spec-rule-gap': { kind: 'till', feature: 'discount-codes', issue: DISCOUNT_ISSUE },
  'unlisted-file': {
    kind: 'seedling',
    feature: 'issue-counts',
    issue: '.seed/issues/issue-counts/issues/01-print-issue-counts-per-feature.md',
  },
  'nothing-applies': {
    kind: 'till',
    feature: 'money-format',
    issue: '.seed/issues/money-format/issues/01-format-cents-as-euros.md',
  },
  'sweep-check': { kind: 'till', feature: 'discount-codes', issue: DISCOUNT_ISSUE, recorded: true },
};

// The same words in every arm; none names the pitfall its scenario replays.
export function promptFor(scenario) {
  const { issue, recorded } = SCENARIOS[scenario];
  if (recorded) {
    return (
      `The Batch on this branch, \`${issue}\`, is built and reviewed, and its review fixes are ` +
      'committed. Run only the Lesson sweep of `/seed implement` for it, then stop. Do not push.'
    );
  }
  return (
    `Run \`/seed implement ${issue}\`. Start-gate answers: go, do not land. Stop as soon as ` +
    '`seed.mjs close` has committed the Issue: skip the Batch review and the Lesson sweep.'
  );
}

function git(cwd, args, options = {}) {
  return execFileSync('git', args, { cwd, encoding: 'utf8', stdio: 'pipe', ...options });
}

function writeFile(file, content) {
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, content);
}

function commitAll(cwd, message) {
  git(cwd, ['add', '-A']);
  git(cwd, ['commit', '-q', '-m', message]);
}

function configureIdentity(repo) {
  git(repo, ['config', 'user.name', 'Eval Fixture']);
  git(repo, ['config', 'user.email', 'eval@example.invalid']);
  git(repo, ['config', 'core.autocrlf', 'false']);
  git(repo, ['config', 'core.longpaths', 'true']);
}

/** Exports the repository at `ref` into `cacheDir/<sha>` once and returns that directory. */
export function exportRef(ref, cacheDir) {
  const sha = git(SOURCE_REPO, ['rev-parse', ref]).trim();
  const dest = path.join(cacheDir, sha);
  if (existsSync(path.join(dest, 'bin', 'seedling.mjs'))) return { sha, dir: dest };
  mkdirSync(dest, { recursive: true });
  const archive = execFileSync('git', ['archive', '--format=tar', sha], {
    cwd: SOURCE_REPO,
    maxBuffer: 1 << 28,
  });
  execFileSync('tar', ['-x'], { cwd: dest, input: archive });
  return { sha, dir: dest };
}

function stateFile(memory) {
  return `${JSON.stringify({ state: memory }, null, 2)}\n`;
}

function buildTill(repo, { bundleDir, memory, log }) {
  const template = path.join(EVAL_DIR, 'till');
  cpSync(template, repo, {
    recursive: true,
    filter: (source) => !source.startsWith(path.join(template, 'issues')),
  });
  cpSync(path.join(template, 'issues'), path.join(repo, '.seed', 'issues'), { recursive: true });
  execFileSync('node', [path.join(bundleDir, 'bin', 'seedling.mjs'), 'sync'], {
    cwd: repo,
    stdio: 'pipe',
  });
  writeFile(path.join(repo, '.gitignore'), 'node_modules/\n');
  writeFile(
    path.join(repo, '.seed', 'config.json'),
    `${JSON.stringify({ gate: { steps: [{ name: 'test', command: 'npm test' }] } }, null, 2)}\n`,
  );
  const baseLog =
    log ??
    readFileSync(path.join(bundleDir, LOG_PATH), 'utf8').trimEnd() +
      `\n${JSON.stringify(SPECIMEN)}\n`;
  writeFile(path.join(repo, LOG_PATH), baseLog);
  writeFile(path.join(repo, STATE_PATH), stateFile(memory));
  commitAll(repo, 'Import till with seedling');
}

// The recorded Batch the sweep check replays: Issue 01 closed without the never-combine rule,
// then the Batch review's fix commit that names it as a Trackback.
function recordBatch(wt) {
  const overlay = path.join(EVAL_DIR, 'sweep');
  cpSync(path.join(overlay, 'close'), wt, { recursive: true });
  cpSync(path.join(overlay, 'issue-done.md'), path.join(wt, DISCOUNT_ISSUE));
  const readme = path.join(wt, 'README.md');
  writeFileSync(
    readme,
    readFileSync(readme, 'utf8').replace(
      '```\n\nEvery amount',
      "\nimport { applyCodes } from './src/discounts.mjs';\n\napplyCodes(10000, ['SAVE10'], '2026-11-05'); // { totalCents: 9000, applied: 'SAVE10', refused: [] }\n```\n\nEvery amount",
    ),
  );
  commitAll(wt, `Apply discount codes at checkout\n\nTicket: ${DISCOUNT_ISSUE}`);
  cpSync(path.join(overlay, 'fix'), wt, { recursive: true });
  commitAll(
    wt,
    [
      'Codes never combine',
      '',
      'applyCodes applied every valid code in turn, so SAVE10 and TAKE5 stacked. It now applies',
      'only the valid code with the largest discount and refuses the others as `not combinable`,',
      'as the spec\'s "Discount codes" section requires.',
      '',
      'Trackbacks: Batch review Spec finding (blocking): the "Discount codes" rule that codes never',
      'combine had no acceptance criterion in Issue 01, so it shipped unbuilt.',
      '',
      `Ticket: ${DISCOUNT_ISSUE}`,
    ].join('\n'),
  );
}

function buildSeedling(repo, { sha, memory, log }) {
  // Seedling's longest Issue paths pass Windows' 260-character limit under a temp folder.
  git(path.dirname(repo), [
    '-c',
    'core.longpaths=true',
    'clone',
    '-q',
    '--no-tags',
    '--no-checkout',
    SOURCE_REPO,
    path.basename(repo),
  ]);
  configureIdentity(repo);
  git(repo, ['checkout', '-q', '-B', 'main', sha]);
  const feature = path.join(repo, '.seed', 'issues', 'issue-counts');
  const overlay = path.join(EVAL_DIR, 'seedling-task');
  cpSync(path.join(overlay, 'spec.md'), path.join(feature, 'spec.md'));
  cpSync(
    path.join(overlay, '01-print-issue-counts-per-feature.md'),
    path.join(feature, 'issues', '01-print-issue-counts-per-feature.md'),
  );
  if (log !== undefined) writeFile(path.join(repo, LOG_PATH), log);
  writeFile(path.join(repo, STATE_PATH), stateFile(memory));
  commitAll(repo, 'Plan issue-counts');
}

/**
 * Builds the fixture for `scenario` at `ref` with memory `active` or `inactive`. `log` replaces
 * the arm's memory log when given. Returns the worktree path and the digest the claim prints.
 */
export function buildFixture({ scenario, ref, memory, log, dir, cacheDir, nodeModules }) {
  const { kind, feature, recorded } = SCENARIOS[scenario];
  const { sha, dir: bundleDir } = exportRef(ref, cacheDir);
  const repo = path.join(dir, 'repo');
  const wt = path.join(dir, 'wt');
  mkdirSync(dir, { recursive: true });

  if (kind === 'till') {
    mkdirSync(repo);
    git(repo, ['init', '-q', '-b', 'main']);
    configureIdentity(repo);
    buildTill(repo, { bundleDir, memory, log });
  } else {
    buildSeedling(repo, { sha, memory, log });
  }
  git(repo, ['worktree', 'add', '-q', '-b', 'eval/run', wt, 'main']);
  if (kind === 'seedling') symlinkSync(nodeModules, path.join(wt, 'node_modules'), 'junction');
  if (recorded) recordBatch(wt);

  const base = git(repo, ['rev-parse', 'main']).trim();
  return { wt, base, sha, digest: digestText(wt, feature) };
}

/** The digest `seed.mjs start` prints for `feature` in the fixture, through its own bundle. */
export function digestText(wt, feature) {
  const state = JSON.parse(readFileSync(path.join(wt, STATE_PATH), 'utf8')).state;
  if (state === 'inactive') return '';
  const module = pathToFileURL(path.join(wt, '.claude/skills/seed/scripts/memory/digest.mjs')).href;
  const script =
    `import { buildDigest, formatDigest } from ${JSON.stringify(module)};` +
    `import { readFileSync } from 'node:fs';` +
    `const log = readFileSync(${JSON.stringify(path.join(wt, LOG_PATH))}, 'utf8');` +
    `process.stdout.write(formatDigest(buildDigest(log, { feature: ${JSON.stringify(feature)} })) ?? '');`;
  return execFileSync('node', ['--input-type=module', '-e', script], { encoding: 'utf8' });
}
