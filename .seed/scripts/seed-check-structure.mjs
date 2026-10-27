#!/usr/bin/env node
// Seedling's, overwritten on every apply -- local edits are lost. Project changes go to .seed/scripts/lib/seed-structure-config.mjs.
// Prints the structural check's warnings for the current branch. Never fails on a warning: work
// in progress may pass through an over-limit state, and the Batch review is where one blocks.
import { repoRoot } from './lib/seed-git.mjs';
import { checkBranchStructure, formatStructureReport } from './lib/seed-structure.mjs';

const root = repoRoot(process.cwd());
const report = root ? await checkBranchStructure(root) : { error: 'not a git repository' };
if (report.error) {
  console.error(`seed:check-structure: ${report.error}`);
  process.exitCode = 1;
} else {
  for (const line of formatStructureReport(report)) console.log(line);
}
