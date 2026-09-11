#!/usr/bin/env node
// Seedling's, overwritten on every apply -- local edits are lost. Project changes go to scripts/setup-steps.mjs.
// `npm run setup` — the environment entry point named by both the SessionStart preflight
// (.claude/hooks/session-start.mjs) and format-and-index.mjs's missing-dependency message.
// Verifies the .nvmrc Node version before doing anything else, then installs dependencies, then
// runs the consumer's own `SETUP_STEPS` (scripts/setup-steps.mjs) after seedling's, unchanged.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import {
  detectPlatform,
  meetsRequiredNodeVersion,
  nodeUpgradeGuidance,
  installSteps,
  runSteps,
  resolveConsumerRoot,
  loadConsumerSteps,
} from './lib/setup.mjs';

async function main() {
  const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const platform = detectPlatform(process.platform);
  const requiredNodeVersion = readFileSync(path.join(repoRoot, '.nvmrc'), 'utf8').trim();

  if (!meetsRequiredNodeVersion(process.version, requiredNodeVersion)) {
    console.error(nodeUpgradeGuidance(platform, requiredNodeVersion, process.version));
    process.exitCode = 1;
    return;
  }

  runSteps(installSteps(repoRoot));

  // Resolved from the working directory, not from repoRoot above: the two coincide today, but
  // repoRoot is derived from this file's own location, which harness-node-modules is expected to
  // relocate into node_modules/seedling — the consumer's root never moves.
  const consumerRoot = resolveConsumerRoot(process.cwd());
  const consumerSteps = await loadConsumerSteps(consumerRoot);
  if (!consumerSteps.ok) {
    process.exitCode = 1;
    return;
  }
  if (consumerSteps.steps.length > 0) {
    runSteps(consumerSteps.steps);
  }

  console.log('\nSetup complete.\n');
}

try {
  await main();
} catch (error) {
  console.error(`Setup failed: ${error.message}`);
  process.exitCode = 1;
}
