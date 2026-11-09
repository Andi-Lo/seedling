#!/usr/bin/env node
// `npm run release -- <major|minor|patch> "<what changed>"` -- the tagging half of the
// "Releasing" cycle documented in README.md. Prepares the next version from the highest existing
// `vX.Y.Z` tag, validates the installed package, commits the versions, tags, and prints the
// `git push` command as a manual next step (this script never pushes -- same convention as
// release-template-branch.mjs). Rebuilding the `template` branch is a separate, conditional step;
// run `npm run release:template-branch` yourself when the change should also reach fresh scaffolds.
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { runInstalledPackageCheck } from './lib/installed-package-check.mjs';
import { releaseRepo } from './lib/release-flow.mjs';
import { BUMP_TYPES } from './lib/release.mjs';

async function main() {
  const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const [bumpType, message] = process.argv.slice(2);

  if (!BUMP_TYPES.includes(bumpType) || !message) {
    console.error(`Usage: npm run release -- <${BUMP_TYPES.join('|')}> "<what changed>"`);
    process.exitCode = 1;
    return;
  }

  const result = await releaseRepo({
    repoRoot,
    bumpType,
    message,
    checkInstalled: () => runInstalledPackageCheck(repoRoot),
  });
  if (!result.ok) {
    console.error(result.reason);
    process.exitCode = 1;
    return;
  }

  console.log(`Released ${result.previousTag ?? '(no earlier tag)'} -> ${result.tag}`);
  console.log(`Created tag ${result.tag} ("${result.tagMessage}").`);
  console.log('');
  console.log('Next steps (not performed by this script):');
  console.log(`  git push origin master ${result.tag}`);
  console.log(`  /bump-consumers ${result.tag}   (or npm run bump-consumers -- ${result.tag})`);
}

await main();
