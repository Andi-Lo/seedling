#!/usr/bin/env node
// `npm run setup` — the environment entry point named by both the SessionStart preflight
// (.claude/hooks/session-start.mjs) and format-and-index.mjs's missing-dependency message.
// Verifies the .nvmrc Node version before doing anything else, then installs dependencies.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import {
  detectPlatform,
  meetsRequiredNodeVersion,
  nodeUpgradeGuidance,
  installSteps,
  runSteps,
} from './lib/setup.mjs';

function main() {
  const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const platform = detectPlatform(process.platform);
  const requiredNodeVersion = readFileSync(path.join(repoRoot, '.nvmrc'), 'utf8').trim();

  if (!meetsRequiredNodeVersion(process.version, requiredNodeVersion)) {
    console.error(nodeUpgradeGuidance(platform, requiredNodeVersion, process.version));
    process.exitCode = 1;
    return;
  }

  runSteps(installSteps(repoRoot));
  console.log('\nSetup complete.\n');
}

try {
  main();
} catch (error) {
  console.error(`Setup failed: ${error.message}`);
  process.exitCode = 1;
}
