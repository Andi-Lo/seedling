import { existsSync, globSync, readFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import path from 'node:path';
import { run } from 'node:test';
import quietTestReporter from './quiet-test-reporter.mjs';

// The directories `npm run test:scripts` covers. A file's tier comes from its name alone, so no
// list of files can drift from the tree.
export const TEST_GLOBS = [
  'bin/*.test.mjs',
  'bin/*/*.test.mjs',
  'scripts/lib/*.test.mjs',
  '.claude/skills/seed/scripts/*.test.mjs',
  '.claude/skills/seed/scripts/*/*.test.mjs',
  '.claude/skills/seed/scripts/*/*/*.test.mjs',
];

export const TIERS = ['fast', 'integration'];
const INTEGRATION_SUFFIX = '.integration.test.mjs';

export const FAST_FILE_BUDGET_MS = 10_000;
const TEST_TIMEOUT_MS = 90_000;

export function tierOf(file) {
  return file.endsWith(INTEGRATION_SUFFIX) ? 'integration' : 'fast';
}

// Repository-relative paths with `/` separators, sorted.
export function allTestFiles(root) {
  const files = TEST_GLOBS.flatMap((pattern) => globSync(pattern, { cwd: root }));
  return [...new Set(files.map((file) => file.split(path.sep).join('/')))].sort();
}

export function testFiles(root, tier) {
  if (!TIERS.includes(tier)) {
    throw new Error(`Unknown test tier "${tier}": expected one of ${TIERS.join(', ')}.`);
  }
  return allTestFiles(root).filter((file) => tierOf(file) === tier);
}

// A test runs a command end to end when it names one of seedling's entry points as a path, or
// imports a shared `*.test.mjs` fixture that does. Whether git is a test's subject or only its
// fixture is a judgement no scan makes; the budget and review cover that half.
// A backtick may close a template-literal path but never opens one: `` `seed.mjs` `` is prose.
const COMMAND_ENTRY = /['"/](?:seed|sync|seedling)\.mjs['"`]/;
const FIXTURE_IMPORT = /from\s+['"](\.{1,2}\/[^'"]+\.test\.mjs)['"]/g;

export function runsCommandEndToEnd(root, file) {
  const source = readFileSync(path.join(root, file), 'utf8');
  if (COMMAND_ENTRY.test(source)) return true;
  return [...source.matchAll(FIXTURE_IMPORT)]
    .map(([, fixture]) => path.join(root, path.dirname(file), fixture))
    .filter((fixture) => existsSync(fixture))
    .some((fixture) => COMMAND_ENTRY.test(readFileSync(fixture, 'utf8')));
}

export function overBudgetMessages(fileDurations, budgetMs, cwd = process.cwd()) {
  return [...fileDurations]
    .filter(([, durationMs]) => durationMs > budgetMs)
    .map(
      ([file, durationMs]) =>
        `✖ ${path.relative(cwd, file)} took ${(durationMs / 1000).toFixed(1)} s, over the ` +
        `fast tier's ${budgetMs / 1000} s budget per file. Rename it ` +
        `*${INTEGRATION_SUFFIX}, or speed it up.`,
    );
}

/**
 * Runs `files` through node:test with the quiet reporter on stdout and resolves to the exit
 * code. A fast-tier file whose own run exceeds `budgetMs` fails the run; pass `budgetMs: null`
 * for no budget. `concurrency` is how many files run at once. An empty `files` fails, since a
 * broken glob would otherwise pass as 0/0.
 */
// The integration tier spends its time spawning processes, not computing, so it scales with
// cores until its longest file is the floor; past 8 it gains nothing. A small sandbox keeps 2 or fewer.
export const INTEGRATION_CONCURRENCY = Math.max(1, Math.min(8, availableParallelism()));

export async function runTestFiles(
  files,
  { budgetMs = FAST_FILE_BUDGET_MS, concurrency = 2 } = {},
) {
  if (files.length === 0) {
    process.stdout.write(
      '✖ No test files matched; check TEST_GLOBS in scripts/lib/test-tiers.mjs.\n',
    );
    return 1;
  }
  const stream = run({ files, concurrency, timeout: TEST_TIMEOUT_MS });
  const fastFileDurations = new Map();
  let passed = true;
  stream.on('test:summary', ({ file, success }) => {
    if (file === undefined) passed = success;
  });
  // The runner reports each file as a test named after its own path, timed from process start;
  // a file's own test:summary leaves out the imports and top-level awaits before its first test.
  stream.on('test:complete', ({ name, file, details }) => {
    if (file && path.resolve(name) === path.resolve(file) && tierOf(file) === 'fast') {
      fastFileDurations.set(file, details.duration_ms);
    }
  });

  const reporter = stream.compose(quietTestReporter);
  for await (const chunk of reporter) process.stdout.write(chunk);

  const overBudget = budgetMs === null ? [] : overBudgetMessages(fastFileDurations, budgetMs);
  for (const message of overBudget) process.stdout.write(`\n${message}\n`);
  return passed && overBudget.length === 0 ? 0 : 1;
}
