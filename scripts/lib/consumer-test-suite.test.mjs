import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readdirSync, rmSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { consumerTestFiles, SCRIPTS_LIB_EXCLUDES } from './consumer-test-suite.mjs';
import { copyTree } from './dist-build.mjs';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

test('every hook, tracker, UI, and consumer-script test file on disk is included in the consumer suite', () => {
  const files = new Set(consumerTestFiles(repoRoot));

  // quality-gate-steps.test.mjs (hooks) and the dist-machinery/self-consistency checks
  // (scripts/lib) are the ticket's own named exceptions -- see consumer-test-suite.mjs's
  // HOOKS_LIB_EXCLUDES/SCRIPTS_LIB_EXCLUDES comments and the matching MANIFEST.exclude entries
  // for why asserting them against node_modules/seedling would test the wrong tree.
  const knownExceptions = {
    '.claude/hooks/lib': new Set(['quality-gate-steps.test.mjs']),
    '.seed/scripts/lib': new Set(),
    '.seed/ui': new Set(),
    'scripts/lib': SCRIPTS_LIB_EXCLUDES,
  };

  for (const [dir, exceptions] of Object.entries(knownExceptions)) {
    const testFiles = readdirSync(path.join(repoRoot, dir)).filter((name) =>
      name.endsWith('.test.mjs'),
    );
    for (const name of testFiles) {
      if (exceptions.has(name)) continue;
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
    for (const dir of ['scripts', '.claude/hooks', '.seed/scripts', '.seed/ui', 'skills']) {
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
