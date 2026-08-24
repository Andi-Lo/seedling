#!/usr/bin/env node
// SessionStart glue for the hook in .claude/settings.json: verifies the Node version and that
// dependencies actually resolve, before the first edit — so a checkout that isn't set up gets
// pointed at `npm run setup` while context is cheap, instead of format-and-index.mjs silently
// skipping its work and the Stop gate hard-blocking later with a raw npm error. See
// docs/agents/quality-gate-hooks.md.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { planSessionStart } from './lib/session-start.mjs';

const PASS = '{}\n';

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
    probeDependency: () => import('prettier'),
  });

  if (plan.ok) {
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
