#!/usr/bin/env node
// `npm run test:scripts:fast`, `test:scripts:integration` and `test:scripts` (both tiers):
// `node scripts/run-tests.mjs <fast|integration|all>`.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { allTestFiles, runTestFiles, testFiles } from './lib/test-tiers.mjs';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const tier = process.argv[2];
const files = tier === 'all' ? allTestFiles(repoRoot) : testFiles(repoRoot, tier);

process.exitCode = await runTestFiles(
  files.map((file) => path.join(repoRoot, file)),
  tier === 'integration' ? { budgetMs: null } : {},
);
