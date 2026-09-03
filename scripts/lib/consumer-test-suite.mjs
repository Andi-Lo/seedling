import { readdirSync } from 'node:fs';
import path from 'node:path';

// scripts/lib test files that are either dist build/apply machinery (never applied to a
// consumer's tree -- see dist-manifest.mjs's MANIFEST.exclude) or checks that only assert
// seedling's own repo is internally self-consistent (a *-parity/*-nudge/*-coverage test
// comparing this manifest, README, or CLAUDE.md against itself). Neither kind means anything
// run against an installed copy of the package, so the consumer suite (`consumerTestFiles`
// below) is every scripts/lib/*.test.mjs file MINUS this list -- glob-minus-exclusions, not a
// hand-maintained inclusion list, so a newly added consumer-script test is picked up for free.
export const SCRIPTS_LIB_EXCLUDES = new Set([
  'backfill-base.test.mjs',
  'dist-apply.test.mjs',
  'dist-build.test.mjs',
  'force-resolver.test.mjs',
  'foreign-claim-parity.test.mjs',
  'interactive-resolver.test.mjs',
  'manifest-coverage.test.mjs',
  'manifest-doc-parity.test.mjs',
  'memory-nudge-presence.test.mjs',
  'memory-state-stub-parity.test.mjs',
  'node-version-parity.test.mjs',
  'readme-heading-parity.test.mjs',
  'readme-scripts.test.mjs',
  'release.test.mjs',
  'session-store-parity.test.mjs',
  'skills-mirror.test.mjs',
  'ticket-path-parity.test.mjs',
  'unified-diff.test.mjs',
  // consumer-test-suite.test.mjs (this module's own test) and dist-build.test.mjs above are the
  // same kind of self-consistency check the rest of this list already excludes.
  'consumer-test-suite.test.mjs',
]);

// Asserts a fixed shape against .claude/hooks/lib/quality-gate-steps.mjs, which ships as the
// consumer's own reconfiguration surface and gets edited per-project (see that file's header
// comment, and the matching MANIFEST.exclude entry for why it never ships either). Run from
// node_modules/seedling it would only ever exercise seedling's own unedited copy of the steps
// file, not whatever the consumer's tree actually has -- worse than useless, since a green
// result here would say nothing about the consumer's own configuration.
const HOOKS_LIB_EXCLUDES = new Set(['quality-gate-steps.test.mjs']);

function testFilesIn(dir, excludes = new Set()) {
  return readdirSync(dir)
    .filter((name) => name.endsWith('.test.mjs') && !excludes.has(name))
    .sort()
    .map((name) => path.join(dir, name));
}

/**
 * The consumer-facing test suite (see .seed/issues/apply-ownership/issues/09-*.md): hook,
 * tracker, UI, and consumer-script tests -- every `.claude/hooks/lib`, `.seed/scripts/lib`,
 * `.seed/ui`, and `scripts/lib` test file, minus the dist build/apply machinery and
 * seedling-self-consistency checks named above. `repoRoot` is the package root that contains
 * those four directories -- seedling's own checkout when run there, or node_modules/seedling
 * when run from an installed copy (see scripts/run-consumer-tests.mjs, which resolves it from
 * its own file location either way).
 */
export function consumerTestFiles(repoRoot) {
  return [
    ...testFilesIn(path.join(repoRoot, '.claude', 'hooks', 'lib'), HOOKS_LIB_EXCLUDES),
    ...testFilesIn(path.join(repoRoot, '.seed', 'scripts', 'lib')),
    ...testFilesIn(path.join(repoRoot, '.seed', 'ui')),
    ...testFilesIn(path.join(repoRoot, 'scripts', 'lib'), SCRIPTS_LIB_EXCLUDES),
  ];
}
