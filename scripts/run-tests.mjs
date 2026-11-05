#!/usr/bin/env node
// `npm run test:scripts:fast`, `test:scripts:integration` and `test:scripts` (both tiers):
// `node scripts/run-tests.mjs <fast|integration|all>`.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  allTestFiles,
  INTEGRATION_CONCURRENCY,
  runTestFiles,
  testFiles,
  TIERS,
} from './lib/test-tiers.mjs';

const USAGE = `usage: node scripts/run-tests.mjs <${[...TIERS, 'all'].join('|')}>`;

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const tier = process.argv[2];

if (tier !== 'all' && !TIERS.includes(tier)) {
  console.error(USAGE);
  process.exitCode = 2;
} else {
  const files = tier === 'all' ? allTestFiles(repoRoot) : testFiles(repoRoot, tier);
  // The budget belongs to the fast tier alone: under `all`, integration files share the CPU and
  // would push a fast file's wall-clock time up. Only the integration tier alone runs wider.
  const options = {
    fast: {},
    integration: { budgetMs: null, concurrency: INTEGRATION_CONCURRENCY },
    all: { budgetMs: null },
  };
  process.exitCode = await runTestFiles(
    files.map((file) => path.join(repoRoot, file)),
    options[tier],
  );
}
