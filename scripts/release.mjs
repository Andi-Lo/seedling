#!/usr/bin/env node
// `npm run release -- <major|minor|patch> "<what changed>"` -- the tagging half of the
// "Releasing" cycle documented in README.md. Computes the next version from the highest
// existing `vX.Y.Z` tag, creates a local annotated tag, and prints the `git push` command as a
// manual next step (this script never pushes -- same convention as release-template-branch.mjs).
// Rebuilding the `template` branch is a separate, conditional step; run
// `npm run release:template-branch` yourself when the change should also reach fresh scaffolds.
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { currentBranch } from './lib/reap.mjs';
import {
  BUMP_TYPES,
  bumpVersion,
  createAnnotatedTag,
  formatVersion,
  isWorkingTreeClean,
  latestVersion,
} from './lib/release.mjs';

function main() {
  const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const [bumpType, message] = process.argv.slice(2);

  if (!BUMP_TYPES.includes(bumpType) || !message) {
    console.error(`Usage: npm run release -- <${BUMP_TYPES.join('|')}> "<what changed>"`);
    process.exitCode = 1;
    return;
  }

  const branch = currentBranch(repoRoot);
  if (branch !== 'master') {
    console.error(`Refusing to release from branch "${branch}" -- switch to master first.`);
    process.exitCode = 1;
    return;
  }

  if (!isWorkingTreeClean(repoRoot)) {
    console.error('Refusing to release with a dirty working tree -- commit or stash first.');
    process.exitCode = 1;
    return;
  }

  const current = latestVersion(repoRoot);
  const next = formatVersion(bumpVersion(current, bumpType));
  const tagMessage = `${next}: ${message}`;

  createAnnotatedTag(repoRoot, next, tagMessage);
  console.log(`Created tag ${next} ("${tagMessage}").`);
  console.log('');
  console.log('Next step (not performed by this script):');
  console.log(`  git push origin ${next}`);
}

main();
