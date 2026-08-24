#!/usr/bin/env node
// PostToolUse glue for the Bash hook in .claude/settings.json: after a `git merge`/`pull`/
// `rebase` command runs, regenerates .seed/issues/INDEX.md so a `merge=union`-resolved
// intermediate state (see .gitattributes) never survives into a commit. See
// docs/agents/quality-gate-hooks.md.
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
