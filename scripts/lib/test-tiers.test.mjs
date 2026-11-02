import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { consumerTestFiles } from './consumer-test-suite.mjs';
import {
  allTestFiles,
  overBudgetMessages,
  runsCommandEndToEnd,
  runTestFiles,
  testFiles,
  tierOf,
} from './test-tiers.mjs';

const repoRoot = path.resolve(import.meta.dirname, '..', '..');
const tiersUrl = pathToFileURL(path.join(import.meta.dirname, 'test-tiers.mjs')).href;

test('both tiers hold files', () => {
  assert.notDeepEqual(testFiles(repoRoot, 'fast'), []);
  assert.notDeepEqual(testFiles(repoRoot, 'integration'), []);
});

test('the full suite holds every test the consumer suite runs', () => {
  const all = new Set(allTestFiles(repoRoot));
  const missing = consumerTestFiles(repoRoot)
    .map((file) => path.relative(repoRoot, file).split(path.sep).join('/'))
    .filter((file) => !all.has(file));
  assert.deepEqual(missing, []);
});

test('a file declares its tier by its name', () => {
  assert.equal(tierOf('bin/sync.integration.test.mjs'), 'integration');
  assert.equal(tierOf('bin/sync.test.mjs'), 'fast');
});

test('an unknown tier is refused', () => {
  assert.throws(() => testFiles(repoRoot, 'slow'), /Unknown test tier "slow"/);
});

test('run-tests.mjs prints its usage for a missing or unknown tier', () => {
  const runner = path.join(repoRoot, 'scripts', 'run-tests.mjs');
  for (const args of [[], ['slow']]) {
    const result = spawnSync(process.execPath, [runner, ...args], { encoding: 'utf8' });
    assert.equal(result.status, 2, args.join(' '));
    assert.match(result.stderr, /usage: node scripts\/run-tests\.mjs <fast\|integration\|all>/);
  }
});

test('an empty file list fails the run instead of passing as 0/0', async () => {
  const write = process.stdout.write;
  process.stdout.write = () => true;
  try {
    assert.equal(await runTestFiles([]), 1);
  } finally {
    process.stdout.write = write;
  }
});

test('no fast-tier file runs a command end to end', () => {
  const misnamed = testFiles(repoRoot, 'fast').filter((file) =>
    runsCommandEndToEnd(repoRoot, file),
  );
  assert.deepEqual(
    misnamed,
    [],
    `These run seed.mjs, sync or seedling.mjs end to end; rename each *.integration.test.mjs: ` +
      misnamed.join(', '),
  );
});

test('a command entry point counts when named as a path, directly or through a fixture', () => {
  const root = mkdtempSync(path.join(os.tmpdir(), 'test-tiers-e2e-'));
  const write = (file, source) => writeFileSync(path.join(root, file), source);
  // Assembled from parts so this file does not itself name an entry point to the repo-wide check.
  const seed = ['seed', 'mjs'].join('.');
  const sync = ['sync', 'mjs'].join('.');
  try {
    write('direct.test.mjs', `const seedEntry = path.resolve(dir, '..', '${seed}');\n`);
    write('template.test.mjs', `const command = \`node "\${root}/${seed}" hook Stop\`;\n`);
    write('backtick.test.mjs', `const entry = \`\${root}/${seed}\`;\n`);
    write('sync.test.mjs', `import { sync } from './${sync}';\n`);
    write('fixture.integration.test.mjs', `export const entry = '${seed}';\n`);
    write('via-fixture.test.mjs', "import { entry } from './fixture.integration.test.mjs';\n");
    write('prose.test.mjs', '// Commands go through `seed.mjs`, never a Skill name.\n');
    write('module.test.mjs', "import { index } from './seed-index.mjs';\n");

    const names = ['direct', 'template', 'backtick', 'sync', 'via-fixture', 'prose', 'module'];
    const flagged = names.filter((name) => runsCommandEndToEnd(root, `${name}.test.mjs`));
    assert.deepEqual(flagged, ['direct', 'template', 'backtick', 'sync', 'via-fixture']);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('only a file over the budget gets the rename-or-speed-up message', () => {
  const messages = overBudgetMessages(
    new Map([
      [path.join('/repo', 'a.test.mjs'), 1500],
      [path.join('/repo', 'b.test.mjs'), 500],
    ]),
    1000,
    '/repo',
  );
  assert.deepEqual(messages, [
    "✖ a.test.mjs took 1.5 s, over the fast tier's 1 s budget per file. Rename it " +
      '*.integration.test.mjs, or speed it up.',
  ]);
});

// runTestFiles calls node:test's run(), which refuses to start from inside a running test file,
// so each run happens in a child process with NODE_TEST_CONTEXT stripped. The child runs a driver
// file rather than `node -e`: run() hands its own execArgv to every test process, and an `-e`
// there would replace the test file.
const SLOW_TEST =
  "import { test } from 'node:test';\n" +
  "test('sleeps', () => new Promise((resolve) => setTimeout(resolve, 300)));\n";

function runWithBudget(fixtureName, budgetMs, fixtureSource = SLOW_TEST) {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'test-tiers-'));
  const fixture = path.join(dir, fixtureName);
  writeFileSync(fixture, fixtureSource);
  const driver = path.join(dir, 'driver.mjs');
  writeFileSync(
    driver,
    `import { runTestFiles } from ${JSON.stringify(tiersUrl)};\n` +
      `process.exitCode = await runTestFiles([${JSON.stringify(fixture)}], ` +
      `{ budgetMs: ${budgetMs} });\n`,
  );
  const env = { ...process.env };
  delete env.NODE_TEST_CONTEXT;
  try {
    return spawnSync(process.execPath, [driver], { cwd: dir, encoding: 'utf8', env });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test('a fast-tier file over the budget fails the run with the rename-or-speed-up message', () => {
  const result = runWithBudget('slow.test.mjs', 100);
  assert.equal(result.status, 1, result.stdout + result.stderr);
  assert.match(result.stdout, /PASS {2}1\/1 tests passed/);
  assert.match(
    result.stdout,
    /slow\.test\.mjs took \d+\.\d s, over the fast tier's 0\.1 s budget per file\. Rename it \*\.integration\.test\.mjs, or speed it up\./,
  );
});

test('the budget counts a file’s module-level work, not only its tests', () => {
  const result = runWithBudget(
    'slow-setup.test.mjs',
    300,
    "import { test } from 'node:test';\n" +
      'await new Promise((resolve) => setTimeout(resolve, 1500));\n' +
      "test('trivial', () => {});\n",
  );
  assert.equal(result.status, 1, result.stdout + result.stderr);
  assert.match(result.stdout, /slow-setup\.test\.mjs took \d+\.\d s, over the fast tier's/);
});

test('an integration-tier file is never held to the budget', () => {
  const result = runWithBudget('slow.integration.test.mjs', 100);
  assert.equal(result.status, 0, result.stdout + result.stderr);
  assert.doesNotMatch(result.stdout, /budget/);
});
