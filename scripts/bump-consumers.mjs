#!/usr/bin/env node
// `npm run bump-consumers -- [vX.Y.Z] [--dry-run]` -- brings every checkout in consumers.json to
// a seedling release tag, the newest on origin by default; see scripts/lib/bump-consumers.mjs.
// Never pushes.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  bumpAll,
  formatSummaryLine,
  planAll,
  readConsumerList,
  resolveTag,
} from './lib/bump-consumers.mjs';

function main() {
  const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const args = process.argv.slice(2);
  const dryRun = args.includes('--dry-run');
  const requested = args.find((arg) => arg !== '--dry-run');

  console.log(
    requested ? `Checking ${requested} on origin...` : 'Finding the newest tag on origin...',
  );
  const { tag, error } = resolveTag(repoRoot, requested);
  if (error) {
    console.error(error);
    process.exitCode = 1;
    return;
  }

  const { paths, hint } = readConsumerList(repoRoot);
  if (hint) {
    console.error(hint);
    process.exitCode = 1;
    return;
  }

  if (dryRun) {
    console.log(`Dry run for ${tag} -- nothing is changed.`);
    for (const line of planAll({ checkouts: paths, tag })) console.log(line);
    return;
  }

  console.log(`Bumping ${paths.length} consumer(s) to ${tag}.`);
  let startedAt;
  const outcomes = bumpAll({
    checkouts: paths,
    tag,
    onStart: (checkout, index) => {
      startedAt = Date.now();
      console.log(`\n[${index + 1}/${paths.length}] ${checkout}`);
    },
    progress: (message) => console.log(`  - ${message}`),
    onDone: (outcome) => {
      const seconds = ((Date.now() - startedAt) / 1000).toFixed(1);
      console.log(`  => ${outcome.status} (${seconds}s)`);
    },
  });

  console.log('\nSummary:');
  for (const outcome of outcomes) console.log(formatSummaryLine(outcome.checkout, outcome));
  if (outcomes.some((outcome) => outcome.status === 'failed')) process.exitCode = 1;

  console.log('\nNext step (not performed by this script): git push in each merged consumer.');
}

main();
