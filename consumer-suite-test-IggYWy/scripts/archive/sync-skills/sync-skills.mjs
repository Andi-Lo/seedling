#!/usr/bin/env node
// RETIRED — see docs/adr/0004-seedling-owns-skill-content.md. This symlinked a personal
// skills library (~/.agents/skills, via SKILLS_SOURCE_DIR) into ~/.claude/skills
// (SKILLS_TARGET_DIR) on the local machine running it. That mechanism structurally can't
// serve cloud or ephemeral sessions — there's no local filesystem to symlink from — which is
// exactly why consumers ended up hand-writing their own vendoring instead (e.g. velato's
// scripts/vendor-skills.mjs). Superseded by seedling shipping the Skill set itself through
// `apply`'s directory tier (see skills/ and scripts/lib/dist-manifest.mjs). Kept here for
// reference only: not wired into package.json or MANIFEST, not exercised by any test.
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { defaultSourceDir, defaultTargetDir, syncSkills } from './lib/skills-sync.mjs';

function loadRepoEnvFile() {
  const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
  const envPath = path.join(repoRoot, '.env');
  if (existsSync(envPath)) {
    process.loadEnvFile(envPath);
  }
}

function main() {
  loadRepoEnvFile();

  const prune = process.argv.includes('--prune');
  const dryRun = process.argv.includes('--dry-run');
  const sourceDir = defaultSourceDir();
  const targetDir = defaultTargetDir();

  console.log(`Syncing skills\n  from ${sourceDir}\n  to   ${targetDir}`);
  if (dryRun) console.log('(dry run — no changes will be made)');

  const plan = syncSkills({ sourceDir, targetDir, prune, dryRun });

  if (plan.toCreate.length > 0) {
    console.log(`\n${dryRun ? 'Would link' : 'Linked'} ${plan.toCreate.length} missing skill(s):`);
    for (const name of plan.toCreate) console.log(`  + ${name}`);
  } else {
    console.log('\nNo missing skills to link.');
  }

  if (plan.dangling.length > 0) {
    const action = !prune
      ? 'found (rerun with --prune to fix)'
      : dryRun
        ? 'would be removed'
        : 'removed';
    console.log(`\n${plan.dangling.length} dangling link(s) ${action}:`);
    for (const name of plan.dangling) console.log(`  ! ${name}`);
  }

  if (plan.occupied.length > 0) {
    console.log(
      `\n${plan.occupied.length} name(s) occupied by a real (non-linked) directory, left alone:`,
    );
    for (const name of plan.occupied) console.log(`  = ${name}`);
  }
}

try {
  main();
} catch (error) {
  console.error(`sync-skills failed: ${error.message}`);
  process.exitCode = 1;
}
