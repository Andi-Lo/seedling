#!/usr/bin/env node
// Seedling's, overwritten on every apply -- local edits are lost. Project changes go to CLAUDE.md.
// `npm run reap` -- removes local branches and worktrees whose commits are already ancestors of
// the default branch. See scripts/lib/reap.mjs for the safety rules (never touches unmerged
// work, the checked-out branch, or a protected release branch).
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { planReap, executeReap } from './lib/reap.mjs';

function parseArgs(argv) {
  const args = { dryRun: false, defaultBranchOverride: undefined };
  for (const arg of argv) {
    if (arg === '--dry-run') {
      args.dryRun = true;
    } else if (arg.startsWith('--default-branch=')) {
      args.defaultBranchOverride = arg.slice('--default-branch='.length);
    }
  }
  return args;
}

function main() {
  const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const args = parseArgs(process.argv.slice(2));

  const plan = planReap(repoRoot, { defaultBranchOverride: args.defaultBranchOverride });
  const worktreesToRemove = plan.worktreePlans.filter((w) => w.action === 'remove');
  const branchesToDelete = plan.branchPlans.filter((b) => b.action === 'delete');

  console.log(`Default branch: ${plan.target}`);

  if (worktreesToRemove.length === 0 && branchesToDelete.length === 0) {
    console.log('Nothing to reap -- every other branch/worktree is unmerged or protected.');
    return;
  }

  for (const w of worktreesToRemove) console.log(`  worktree remove  ${w.path} (${w.branch})`);
  for (const b of branchesToDelete) console.log(`  branch   delete  ${b.branch}`);

  if (args.dryRun) {
    console.log('\nDry run -- nothing removed. Re-run without --dry-run to apply.');
    return;
  }

  const result = executeReap(repoRoot, plan);
  console.log(
    `\nRemoved ${result.removedWorktrees.length} worktree(s) and ${result.removedBranches.length} branch(es).`,
  );
  if (result.errors.length > 0) {
    console.log('\nErrors:');
    for (const error of result.errors) console.log(`  ${error}`);
    process.exitCode = 1;
  }
}

main();
