#!/usr/bin/env node
// Seedling's, overwritten on every apply -- local edits are lost. Project changes go to CLAUDE.md.
// PostToolUse glue for the Bash hook in .claude/settings.json: after a `git merge`/`pull`/
// `rebase` command runs, regenerates .seed/.local/INDEX.md — gitignored, so nothing about this
// keeps a commit clean, but the local file would otherwise sit stale until the next ticket claim
// or edit under .seed/issues/ regenerates it. See .seed/agents/docs/quality-gate-hooks.md.
import { readStdin } from './lib/read-stdin.mjs';
import { shouldRegenIndexAfterCommand } from './lib/regen-index-after-merge.mjs';
import { regenIndex } from './lib/regen-index.mjs';

const PASS = '{}\n';

function main() {
  let payload;
  try {
    payload = JSON.parse(readStdin());
  } catch {
    process.stdout.write(PASS);
    return;
  }

  if (shouldRegenIndexAfterCommand(payload?.tool_input?.command)) {
    regenIndex();
  }

  process.stdout.write(PASS);
}

main();
