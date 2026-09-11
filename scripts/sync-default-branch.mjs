#!/usr/bin/env node
// Seedling's, overwritten on every apply -- local edits are lost. Project changes go to CLAUDE.md.
// `npm run sync-default-branch` -- see scripts/lib/sync-default-branch.mjs for the precondition
// checks, strategy selection, and the reasoning behind them.
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import {
  planSync,
  executeSync,
  nextPushCommand,
  CONFLICT_SKILL_PATH,
} from './lib/sync-default-branch.mjs';

function main() {
  const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

  const plan = planSync(repoRoot);
  if (plan.action === 'refuse') {
    console.error(plan.reason);
    process.exitCode = 1;
    return;
  }

  console.log(`Fetching origin and syncing ${plan.branch} onto origin/${plan.target}...`);
  const result = executeSync(repoRoot, plan);

  if (result.conflict) {
    const abortCommand = result.strategy === 'rebase' ? 'git rebase --abort' : 'git merge --abort';
    console.error(
      `\nConflict while ${result.strategy === 'rebase' ? 'rebasing' : 'merging'} onto ` +
        `origin/${plan.target} -- the repo is left exactly where git stopped, mid-${result.strategy}.\n` +
        `Resolve it there; do not run \`${abortCommand}\`.\n` +
        `See ${CONFLICT_SKILL_PATH}.`,
    );
    process.exitCode = 1;
    return;
  }

  const commitWord = result.commitCount === 1 ? 'commit' : 'commits';
  console.log(
    `\nSynced ${plan.branch} onto origin/${plan.target} via ${result.strategy} ` +
      `(${result.commitCount} ${commitWord}). New tip: ${result.newTip.slice(0, 12)}`,
  );
  console.log('\nNext step (not performed by this script):');
  console.log(`  ${nextPushCommand(result.strategy, plan.branch)}`);
}

main();
