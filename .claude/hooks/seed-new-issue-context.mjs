#!/usr/bin/env node
// Seedling's, overwritten on every apply -- local edits are lost. Project changes go to CLAUDE.md.
// PreToolUse glue for the Bash hook in .claude/settings.json: reads the hook event JSON from
// stdin and, for an about-to-run seed-new-issue.mjs invocation, returns
// .seed/agents/docs/issue-tracker.md's own bullet about it as additionalContext. Never blocks or
// rewrites the command — this hook's concern is discoverability, not enforcement (that's
// ticket-creation-guard.mjs's job). See .seed/agents/docs/quality-gate-hooks.md.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { readStdin } from './lib/read-stdin.mjs';
import { planSeedNewIssueContext } from './lib/seed-new-issue-context.mjs';

const PASS = '{}\n';

function readDocTextOrNull(repoRoot) {
  try {
    return readFileSync(path.join(repoRoot, 'docs', 'agents', 'issue-tracker.md'), 'utf8');
  } catch {
    return null;
  }
}

function main() {
  let payload;
  try {
    payload = JSON.parse(readStdin());
  } catch {
    process.stdout.write(PASS);
    return;
  }

  const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
  const plan = planSeedNewIssueContext(payload?.tool_input?.command, readDocTextOrNull(repoRoot));
  if (!plan.inject) {
    process.stdout.write(PASS);
    return;
  }

  process.stdout.write(
    JSON.stringify({
      hookSpecificOutput: {
        hookEventName: 'PreToolUse',
        permissionDecision: 'allow',
        additionalContext: plan.context,
      },
    }) + '\n',
  );
}

main();
