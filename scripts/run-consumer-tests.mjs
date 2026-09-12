#!/usr/bin/env node
// Runs the consumer-facing test suite (scripts/lib/consumer-test-suite.mjs) from wherever this
// file itself lives -- seedling's own checkout during local dev, or node_modules/seedling once
// installed as a dependency. `npm run test:scripts:consumer` (unrenamed in MANIFEST.consumerScripts,
// dist-manifest.mjs) invokes this to verify the installed copy's own integrity -- distinct from
// `npm run test:scripts`, which tests the consumer's own vendored tests (harness-hardening/48).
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
