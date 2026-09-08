#!/usr/bin/env node
// Runs the consumer-facing test suite (scripts/lib/consumer-test-suite.mjs) from wherever this
// file itself lives -- seedling's own checkout during local dev, or node_modules/seedling once
// installed as a dependency. That's what MANIFEST.consumerScripts' `test:scripts` rename
// (dist-manifest.mjs) points a consumer's `npm run test:scripts` at: the harness suite running
// from the installed package's own tree, not from files copied into the consumer's tree (which,
// as of ticket 09, no longer holds any `*.test.mjs` file at all).
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { consumerTestFiles } from './lib/consumer-test-suite.mjs';

const packageRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
// node --test's --test-reporter loads its target through the ESM resolver, which rejects a
// bare Windows drive-letter path ("C:\...") as an unsupported URL scheme -- pathToFileURL gives
// it a real file:// URL instead, working on every platform.
const reporterPath = pathToFileURL(
  path.join(packageRoot, 'scripts', 'lib', 'quiet-test-reporter.mjs'),
).href;
const testFiles = consumerTestFiles(packageRoot);

const result = spawnSync(
  process.execPath,
  ['--test', `--test-reporter=${reporterPath}`, ...testFiles],
  { stdio: 'inherit' },
);

if (result.error) throw result.error;
process.exit(result.status ?? 1);
