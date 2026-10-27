import { readdirSync } from 'node:fs';
import path from 'node:path';

// A scripts/lib test that checks only seedling's own repository -- reading its docs, README, or
// manifest -- declares itself by name: one of these suffixes keeps it out of the consumer suite
// without a list entry. Such a test means nothing against an installed copy, whose tree lacks
// those files.
const MAINTAINER_ONLY_NAME = /-(presence|parity|coverage|nudge)\.test\.mjs$/;

export function isMaintainerOnlyByName(testFileName) {
  return MAINTAINER_ONLY_NAME.test(testFileName);
}

// Maintainer-only tests the naming convention above does not cover: the dist build/apply and
// release machinery, the skills mirror, and this suite's own test (see dist-manifest.mjs's
// MANIFEST.exclude). A test that reads seedling's own docs takes a convention name instead.
export const SCRIPTS_LIB_EXCLUDES = new Set([
  'backfill-base.test.mjs',
  'consumer-test-suite.test.mjs',
  'dist-apply.test.mjs',
  'dist-build.test.mjs',
  'force-resolver.test.mjs',
  'interactive-resolver.test.mjs',
  'release.test.mjs',
  'skills-mirror.test.mjs',
  'unified-diff.test.mjs',
]);

const CHECKOUT_ROOT_DECLARATION =
  /const (\w+) = path\.resolve\([^;]*?import\.meta\.(?:dirname|url)\)*,\s*'\.\.',\s*'\.\.',?\s*\)/;
const JOIN_CALL = /path\.join\(\s*(\w+)\s*,[^)]*\)/g;
const SEEDLING_DOC_PATH =
  /['"](README\.md|CLAUDE\.md|CONTEXT\.md|ARCHITECTURE\.md|docs\/|\.seed\/agents\/|\.seed\/issues\/|\.claude\/rules\/)|'\.seed',\s*'(agents|issues)'|'\.claude',\s*'rules'|'docs',/;

// Seedling's own docs are the repo-only files a consumer's installed copy lacks. A test reads
// them when it resolves the checkout from its own location and names one as a path literal that
// is not joined onto another directory, such as a scratch repository. This is a text heuristic:
// a doc path quoted inside a fixture string counts as a read.
export function readsSeedlingDocs(testSource) {
  const checkoutRoot = CHECKOUT_ROOT_DECLARATION.exec(testSource)?.[1];
  if (!checkoutRoot) return false;
  const withoutScratchJoins = testSource.replace(JOIN_CALL, (call, base) =>
    base === checkoutRoot ? call : '',
  );
  return SEEDLING_DOC_PATH.test(withoutScratchJoins);
}

// quality-gate-steps.mjs is the consumer's own reconfiguration surface (edited per-project, never
// shipped -- see its header and the matching MANIFEST.exclude). Its test would only exercise
// seedling's unedited copy from node_modules/seedling, saying nothing about the consumer's config.
const HOOKS_LIB_EXCLUDES = new Set(['quality-gate-steps.test.mjs']);

function testFilesIn(dir, isExcluded = () => false) {
  return readdirSync(dir)
    .filter((name) => name.endsWith('.test.mjs') && !isExcluded(name))
    .sort()
    .map((name) => path.join(dir, name));
}

function bundleTestFiles(dir) {
  return readdirSync(dir, { recursive: true })
    .filter((name) => name.endsWith('.test.mjs'))
    .sort()
    .map((name) => path.join(dir, name));
}

/**
 * The consumer-facing test suite (see .seed/issues/apply-ownership/issues/09-*.md): hook,
 * tracker, UI, and consumer-script tests -- every `.claude/hooks/lib` and `scripts/lib` test file, every test in the
 * Seed bundle's `scripts/`, minus the dist build/apply machinery and the
 * maintainer-only checks named by convention above. `repoRoot` is the package root that contains
 * those directories -- seedling's own checkout when run there, or node_modules/seedling
 * when run from an installed copy (see scripts/run-consumer-tests.mjs, which resolves it from
 * its own file location either way).
 */
export function consumerTestFiles(repoRoot) {
  return [
    ...testFilesIn(path.join(repoRoot, '.claude', 'hooks', 'lib'), (name) =>
      HOOKS_LIB_EXCLUDES.has(name),
    ),
    ...bundleTestFiles(path.join(repoRoot, '.claude', 'skills', 'seed', 'scripts')),
    ...testFilesIn(
      path.join(repoRoot, 'scripts', 'lib'),
      (name) => SCRIPTS_LIB_EXCLUDES.has(name) || isMaintainerOnlyByName(name),
    ),
  ];
}
