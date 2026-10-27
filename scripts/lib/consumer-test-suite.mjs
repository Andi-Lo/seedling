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
  'batch-review-presence.test.mjs',
  'dist-apply.test.mjs',
  'dist-build.test.mjs',
  'force-resolver.test.mjs',
  'foreign-claim-parity.test.mjs',
  'harness-doc-links.test.mjs',
  'implement-batch-presence.test.mjs',
  'interactive-resolver.test.mjs',
  'manifest-coverage.test.mjs',
  'manifest-doc-parity.test.mjs',
  'memory-nudge-presence.test.mjs',
  'memory-state-stub-parity.test.mjs',
  'node-version-parity.test.mjs',
  'ownership-header-parity.test.mjs',
  'quality-gate-docs-parity.test.mjs',
  'readme-heading-parity.test.mjs',
  'readme-scripts.test.mjs',
  'release.test.mjs',
  'session-store-parity.test.mjs',
  'skills-mirror.test.mjs',
  'spike-presence.test.mjs',
  'ticket-path-parity.test.mjs',
  'tracker-batch-rules-presence.test.mjs',
  'unified-diff.test.mjs',
  'consumer-test-suite.test.mjs',
]);

// quality-gate-steps.mjs is the consumer's own reconfiguration surface (edited per-project, never
// shipped -- see its header and the matching MANIFEST.exclude). Its test would only exercise
// seedling's unedited copy from node_modules/seedling, saying nothing about the consumer's config.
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
