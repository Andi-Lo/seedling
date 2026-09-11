#!/usr/bin/env node
// Seedling's, overwritten on every apply -- local edits are lost. Project changes go to CLAUDE.md.
import { writeIndex } from './lib/seed-index.mjs';

function main() {
  const result = writeIndex();
  console.log(
    result.wrote
      ? `Wrote ${result.path} (${result.featureCount} feature dir(s)).`
      : `${result.path} already up to date (${result.featureCount} feature dir(s)) — skipped write.`,
  );
}

main();
