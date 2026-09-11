#!/usr/bin/env node
// Seedling's, overwritten on every apply -- local edits are lost. Project changes go to CLAUDE.md.
// PreToolUse glue for the Write hook in .claude/settings.json: reads the hook event JSON from
// stdin and denies creating a new ticket file directly instead of via seed-new-issue.mjs. See
// .seed/agents/docs/quality-gate-hooks.md.
import { existsSync } from 'node:fs';
import { readStdin } from './lib/read-stdin.mjs';
import { planTicketCreationGuard } from './lib/ticket-creation-guard.mjs';

const PASS = '{}\n';

function main() {
  let payload;
  try {
    payload = JSON.parse(readStdin());
  } catch {
    process.stdout.write(PASS);
    return;
  }

  const plan = planTicketCreationGuard(payload?.tool_input?.file_path, existsSync);
  if (!plan.deny) {
    process.stdout.write(PASS);
    return;
  }

  process.stdout.write(
    JSON.stringify({
      hookSpecificOutput: {
        hookEventName: 'PreToolUse',
        permissionDecision: 'deny',
        permissionDecisionReason: plan.reason,
      },
    }) + '\n',
  );
}

main();
