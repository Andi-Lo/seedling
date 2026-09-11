#!/usr/bin/env node
// Seedling's, overwritten on every apply -- local edits are lost. Project changes go to CLAUDE.md.
// SubagentStart glue for the hook in .claude/settings.json: runs the same environment check as
// session-start.mjs, but for a subagent's own turn. SessionStart never fires when a subagent is
// spawned via the Agent tool — it only fires for the top-level session's own start/resume/clear —
// so a skill that spawns many subagents into one session (see skills/orchestrate) would otherwise
// never get a fresh readiness check per subagent. SubagentStart can't block subagent creation,
// only show a systemMessage — the same advisory-only shape session-start.mjs already uses. The
// one thing it does beyond advising is the same `npm install` session-start.mjs runs for a
// worktree resolving against the wrong inherited node_modules; the per-worktree lock inside
// installDependencies is what keeps concurrently spawned subagents from each starting one.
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

  process.stdout.write(JSON.stringify({ systemMessage: plan.message }) + '\n');
}

main();
