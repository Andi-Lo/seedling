#!/usr/bin/env node
// Seedling's, overwritten on every apply -- local edits are lost. Project changes go to CLAUDE.md.
// PreToolUse glue for the Bash hook in .claude/settings.json: reads the hook event JSON from
// stdin and denies an unscoped or unbounded `find` invocation. See .seed/agents/docs/quality-gate-hooks.md.
import { readStdin } from './lib/read-stdin.mjs';
import { planUnboundedFindGuard } from './lib/unbounded-find-guard.mjs';

const PASS = '{}\n';

function main() {
  let payload;
  try {
    payload = JSON.parse(readStdin());
  } catch {
    process.stdout.write(PASS);
    return;
  }

  const plan = planUnboundedFindGuard(payload?.tool_input?.command);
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
