#!/usr/bin/env node
// `npm run bump-consumers -- <tag>` -- brings every checkout in consumers.json to a seedling
// release tag; see scripts/lib/bump-consumers.mjs. Never pushes.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseVersionTag } from './lib/release.mjs';
import { bumpAll, formatSummaryLine, readConsumerList } from './lib/bump-consumers.mjs';

function main() {
  const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const [tag] = process.argv.slice(2);
  if (!tag || !parseVersionTag(tag)) {
    console.error('Usage: npm run bump-consumers -- vX.Y.Z');
    process.exitCode = 1;
    return;
  }

  const { paths, hint } = readConsumerList(repoRoot);
  if (hint) {
    console.error(hint);
    process.exitCode = 1;
    return;
  }

  const outcomes = bumpAll({ checkouts: paths, tag });
  for (const outcome of outcomes) console.log(formatSummaryLine(outcome.checkout, outcome));
  if (outcomes.some((outcome) => outcome.status === 'failed')) process.exitCode = 1;

  console.log('\nNext step (not performed by this script): git push in each merged consumer.');
}

main();
