#!/usr/bin/env node
// Seedling's, overwritten on every apply -- local edits are lost. Project changes go to CLAUDE.md.
// PreToolUse glue for the Write|Edit hook in .claude/settings.json: reads the hook event JSON
// from stdin and denies edits to .env-shaped files. See .seed/agents/docs/quality-gate-hooks.md.
import { readStdin } from './lib/read-stdin.mjs';
import { planEnvBlock } from './lib/env-block.mjs';

const PASS = '{}\n';

function main() {
  let payload;
  try {
    payload = JSON.parse(readStdin());
  } catch {
    process.stdout.write(PASS);
    return;
  }

  const plan = planEnvBlock(payload?.tool_input?.file_path);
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
