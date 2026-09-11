#!/usr/bin/env node
// Seedling's, overwritten on every apply -- local edits are lost. Project changes go to CLAUDE.md.
// PreToolUse glue for the Bash hook in .claude/settings.json: reads the hook event JSON from
// stdin and appends `2>&1 | tail -n 150` to noisy, unpiped test/build commands so their output
// doesn't flood the transcript. See .seed/agents/docs/quality-gate-hooks.md.
import { readStdin } from './lib/read-stdin.mjs';
import { planBashNoiseTrim } from './lib/bash-noise-trim.mjs';

const PASS = '{}\n';

function main() {
  let payload;
  try {
    payload = JSON.parse(readStdin());
  } catch {
    process.stdout.write(PASS);
    return;
  }

  const plan = planBashNoiseTrim(payload?.tool_input?.command);
  if (!plan.trim) {
    process.stdout.write(PASS);
    return;
  }

  process.stdout.write(
    JSON.stringify({
      hookSpecificOutput: {
        hookEventName: 'PreToolUse',
        permissionDecision: 'allow',
        updatedInput: { command: plan.updatedCommand },
      },
    }) + '\n',
  );
}

main();
