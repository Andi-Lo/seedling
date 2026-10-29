import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  consumerTestFiles,
  isMaintainerOnlyByName,
  readsSeedlingDocs,
  SCRIPTS_LIB_EXCLUDES,
} from './consumer-test-suite.mjs';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

test('every hook, tracker, UI, and consumer-script test file on disk is included in the consumer suite', () => {
  const files = new Set(consumerTestFiles(repoRoot));

  // The dist machinery and the maintainer-only checks named by convention (scripts/lib) are the
  // exceptions -- see consumer-test-suite.mjs for why
  // asserting them against node_modules/seedling would test the wrong tree.
  const knownExceptions = {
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

const CONVENTION = 'end its name in -presence, -parity, -coverage, or -nudge';

test('a scripts/lib test named by the maintainer-only convention stays out of the consumer suite without a list entry', () => {
  const root = mkdtempSync(path.join(os.tmpdir(), 'consumer-suite-names-'));
  try {
    for (const dir of ['.claude/skills/seed/scripts', 'scripts/lib']) {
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
