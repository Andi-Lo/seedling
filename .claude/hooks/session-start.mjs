#!/usr/bin/env node
// Seedling's, overwritten on every apply -- local edits are lost. Project changes go to CLAUDE.md.
// SessionStart glue for the hook in .claude/settings.json: verifies the Node version and that
// dependencies actually resolve, before the first edit — so a checkout that isn't set up gets
// pointed at `npm run setup` while context is cheap, instead of format-and-index.mjs silently
// skipping its work and the Stop gate hard-blocking later with a raw npm error. A nested
// worktree that resolves against its parent checkout's node_modules when its own branch needs a
// different tree gets `npm install` run in place, which is why this hook's timeout in
// settings.json is minutes rather than seconds. See .seed/agents/docs/quality-gate-hooks.md.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { planSessionStart, dependencyOwnerRoot } from './lib/session-start.mjs';
import { installDependencies } from './lib/install-dependencies.mjs';

const PASS = '{}\n';
const require = createRequire(import.meta.url);

function readRequiredNodeVersion(repoRoot) {
  try {
    return readFileSync(path.join(repoRoot, '.nvmrc'), 'utf8').trim();
  } catch {
    return null;
  }
}

async function main() {
  const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
  const requiredNodeVersion = readRequiredNodeVersion(repoRoot);

  const plan = await planSessionStart({
    nodeVersion: process.version,
    requiredNodeVersion,
    repoRoot,
    probeDependency: () => import('prettier'),
    probeDependencyOwner: () => dependencyOwnerRoot(require.resolve('prettier')),
    installDependencies,
    announce: (text) => process.stderr.write(`${text}\n`),
  });

  if (plan.ok && !plan.message) {
    process.stdout.write(PASS);
    return;
  }

  process.stdout.write(
    JSON.stringify({
      systemMessage: plan.message,
      hookSpecificOutput: {
        hookEventName: 'SessionStart',
        additionalContext: plan.message,
      },
    }) + '\n',
  );
}

main();
