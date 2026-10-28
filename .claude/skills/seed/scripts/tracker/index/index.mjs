#!/usr/bin/env node
/* eslint-disable */
import { writeIndex } from './index-markdown.mjs';

function main() {
  const result = writeIndex();
  console.log(
    result.wrote
      ? `Wrote ${result.path} (${result.featureCount} feature dir(s)).`
      : `${result.path} already up to date (${result.featureCount} feature dir(s)) — skipped write.`,
  );
}

main();
