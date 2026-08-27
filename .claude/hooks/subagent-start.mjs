#!/usr/bin/env node
// SubagentStart glue for the hook in .claude/settings.json: runs the same environment check as
// session-start.mjs, but for a subagent's own turn. SessionStart never fires when a subagent is
// spawned via the Agent tool — it only fires for the top-level session's own start/resume/clear —
// so a skill that spawns many subagents into one session (see skills/orchestrate) would otherwise
// never get a fresh readiness check per subagent. SubagentStart can't block subagent creation,
// only show a systemMessage — the same advisory-only shape session-start.mjs already uses.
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

  process.stdout.write(JSON.stringify({ systemMessage: plan.message }) + '\n');
}

main();
