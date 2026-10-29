#!/usr/bin/env node
// `npm run test:scripts:installed` -- runs the installed-package check on its own. It exits
// non-zero when the package fails its consumer suite without a `.git`.
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { runInstalledPackageCheck } from './lib/installed-package-check.mjs';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
process.exitCode = await runInstalledPackageCheck(repoRoot);
