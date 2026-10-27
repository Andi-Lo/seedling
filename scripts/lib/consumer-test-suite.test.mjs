import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import {
  consumerTestFiles,
  isMaintainerOnlyByName,
  readsSeedlingDocs,
  SCRIPTS_LIB_EXCLUDES,
} from './consumer-test-suite.mjs';
import { copyTree } from './dist-build.mjs';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

test('every hook, tracker, UI, and consumer-script test file on disk is included in the consumer suite', () => {
  const files = new Set(consumerTestFiles(repoRoot));

  // quality-gate-steps.test.mjs (hooks), the dist machinery, and the maintainer-only checks named
  // by convention (scripts/lib) are the exceptions -- see consumer-test-suite.mjs for why
  // asserting them against node_modules/seedling would test the wrong tree.
  const knownExceptions = {
    '.claude/hooks/lib': new Set(['quality-gate-steps.test.mjs']),
    'scripts/lib': SCRIPTS_LIB_EXCLUDES,
  };

  for (const [dir, exceptions] of Object.entries(knownExceptions)) {
    const testFiles = readdirSync(path.join(repoRoot, dir)).filter((name) =>
      name.endsWith('.test.mjs'),
    );
    for (const name of testFiles) {
      if (exceptions.has(name)) continue;
      if (dir === 'scripts/lib' && isMaintainerOnlyByName(name)) continue;
      const fullPath = path.join(repoRoot, dir, name);
      assert.equal(
        files.has(fullPath),
        true,
        `${dir}/${name} is a hook/tracker/UI/consumer-script test file but consumerTestFiles(repoRoot) omits it`,
      );
    }
  }
});

test('the consumer suite never includes a dist-machinery or self-consistency test', () => {
  const files = consumerTestFiles(repoRoot).map((filePath) => path.basename(filePath));
  for (const excluded of [
    'dist-build.test.mjs',
    'dist-apply.test.mjs',
    'manifest-coverage.test.mjs',
    'backfill-base.test.mjs',
    'force-resolver.test.mjs',
    'interactive-resolver.test.mjs',
    'unified-diff.test.mjs',
  ]) {
    assert.equal(
      files.includes(excluded),
      false,
      `${excluded} should not be in the consumer suite`,
    );
  }
});

test("running the consumer suite from a directory that is not seedling's checkout (no .git) passes", () => {
  // Shaped like a real installed dependency: the package copy below is the node_modules/seedling
  // stand-in (a plain file copy, no .git of its own -- exactly what npm's git-dependency install
  // leaves behind). It lives in this repo's own node_modules (rather than an unrelated os.tmpdir())
  // so that walking up parent directories to resolve prettier/eslint (as
  // .claude/hooks/format-and-index.mjs's `import('prettier')` does) lands on an already-installed
  // node_modules the same way it would from inside a consumer's real node_modules/seedling.
  // node_modules also keeps it invisible to repo-wide walks running in parallel tests, which would
  // otherwise trip over it appearing and vanishing. cwd is this repo's own root: in real life
  // that's the consumer's own project root (which does have git history for
  // lastActivityTimestamp's real test to walk) -- the property this test proves is that the
  // *package* needs no .git, not that nothing involved anywhere has one.
  const packageDir = mkdtempSync(path.join(repoRoot, 'node_modules', '.consumer-suite-test-'));
  try {
    for (const dir of ['scripts', '.claude/hooks', '.claude/skills/seed/scripts', 'skills']) {
      copyTree(path.join(repoRoot, dir), path.join(packageDir, dir));
    }

    // See the memory log's node:test-reporter subprocess gotcha (feature apply-ownership /
    // harness-hardening/35): a spawned `node --test` child inherits NODE_TEST_CONTEXT from
    // this file's own `node --test` run, which makes it report over an internal IPC protocol
    // instead of behaving like a top-level run -- strip it so this exercises the real CLI path.
    const env = { ...process.env };
    delete env.NODE_TEST_CONTEXT;

    const result = spawnSync(
      process.execPath,
      [path.join(packageDir, 'scripts', 'run-consumer-tests.mjs')],
      {
        cwd: repoRoot,
        env,
        encoding: 'utf8',
      },
    );

    assert.equal(
      result.status,
      0,
      `expected the consumer suite to pass; stdout:\n${result.stdout}\nstderr:\n${result.stderr}`,
    );
  } finally {
    rmSync(packageDir, { recursive: true, force: true });
  }
});

const CONVENTION = 'end its name in -presence, -parity, -coverage, or -nudge';

test('a scripts/lib test named by the maintainer-only convention stays out of the consumer suite without a list entry', () => {
  const root = mkdtempSync(path.join(os.tmpdir(), 'consumer-suite-names-'));
  try {
    for (const dir of ['.claude/hooks/lib', '.claude/skills/seed/scripts', 'scripts/lib']) {
      mkdirSync(path.join(root, dir), { recursive: true });
    }
    for (const name of [
      'new-rule-presence.test.mjs',
      'new-doc-parity.test.mjs',
      'new-manifest-coverage.test.mjs',
      'new-memory-nudge.test.mjs',
      'consumer-script.test.mjs',
    ]) {
      writeFileSync(path.join(root, 'scripts/lib', name), '');
    }

    const names = consumerTestFiles(root).map((filePath) => path.basename(filePath));

    assert.deepEqual(names, ['consumer-script.test.mjs']);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('SCRIPTS_LIB_EXCLUDES lists only tests the maintainer-only naming convention does not cover', () => {
  const coveredByName = [...SCRIPTS_LIB_EXCLUDES].filter(isMaintainerOnlyByName);
  assert.deepEqual(
    coveredByName,
    [],
    `drop these from SCRIPTS_LIB_EXCLUDES: they ${CONVENTION}, which already keeps them out`,
  );
});

test("no scripts/lib test in the consumer suite reads seedling's own docs", () => {
  const consumerScriptTests = consumerTestFiles(repoRoot).filter(
    (filePath) => path.dirname(filePath) === path.join(repoRoot, 'scripts', 'lib'),
  );
  const docReaders = consumerScriptTests
    .filter((filePath) => readsSeedlingDocs(readFileSync(filePath, 'utf8')))
    .map((filePath) => path.basename(filePath));
  assert.deepEqual(
    docReaders,
    [],
    `these read seedling's own docs, which a consumer's copy lacks: ${CONVENTION}`,
  );
});

test("readsSeedlingDocs flags a checkout-rooted read of a repo-only doc, not a scratch repository's file", () => {
  const checkoutRoot = "const repoRoot = path.resolve(import.meta.dirname, '..', '..');\n";
  assert.equal(readsSeedlingDocs(`${checkoutRoot}read('README.md');`), true);
  assert.equal(readsSeedlingDocs(`${checkoutRoot}const DOC = '.seed/agents/docs/x.md';`), true);
  assert.equal(
    readsSeedlingDocs(`${checkoutRoot}path.join(repoRoot, '.seed', 'agents', 'docs');`),
    true,
  );
  assert.equal(readsSeedlingDocs(`${checkoutRoot}read('skills/fix/SKILL.md');`), false);
  assert.equal(readsSeedlingDocs("writeFileSync(path.join(repo, 'README.md'), '');"), false);
  assert.equal(
    readsSeedlingDocs(`${checkoutRoot}const body = '---\\nSee \`.seed/agents/docs/x.md\`';`),
    false,
  );
});

test('readsSeedlingDocs flags a checkout root that prettier wrapped across lines', () => {
  const wrapped =
    'const seedlingCheckoutRoot = path.resolve(\n' +
    '  path.dirname(fileURLToPath(import.meta.url)),\n' +
    "  '..',\n" +
    "  '..',\n" +
    ');\n' +
    "read('README.md');";
  assert.equal(readsSeedlingDocs(wrapped), true);
});

test('readsSeedlingDocs flags a repo-only doc folder named as joined segments', () => {
  const checkoutRoot = "const repoRoot = path.resolve(import.meta.dirname, '..', '..');\n";
  for (const join of [
    "path.join(repoRoot, '.seed', 'issues', 'x', 'spec.md')",
    "path.join(repoRoot, 'docs', 'explainers')",
  ]) {
    assert.equal(readsSeedlingDocs(`${checkoutRoot}${join};`), true, join);
  }
});

test("readsSeedlingDocs ignores a scratch repository's README.md in a test that also resolves the checkout", () => {
  const checkoutRoot = "const repoRoot = path.resolve(import.meta.dirname, '..', '..');\n";
  const scratchWrite = "writeFileSync(path.join(tmpRepo, 'README.md'), '');";
  assert.equal(readsSeedlingDocs(`${checkoutRoot}${scratchWrite}`), false);
  assert.equal(readsSeedlingDocs(`${checkoutRoot}${scratchWrite}read('CONTEXT.md');`), true);
});

test('every test in the Seed bundle is included in the consumer suite', () => {
  const files = new Set(consumerTestFiles(repoRoot));
  const bundleScripts = path.join(repoRoot, '.claude', 'skills', 'seed', 'scripts');
  const bundleTests = readdirSync(bundleScripts, { recursive: true })
    .filter((name) => name.endsWith('.test.mjs'))
    .map((name) => path.join(bundleScripts, name));
  assert.ok(bundleTests.length > 0);
  for (const testFile of bundleTests) assert.ok(files.has(testFile), testFile);
});
