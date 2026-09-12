#!/usr/bin/env node
// Seedling's, overwritten on every apply -- local edits are lost. Project changes go to CLAUDE.md.
// PostToolUse glue for the Write|Edit hook in .claude/settings.json: reads the hook event JSON
// from stdin, re-reads the edited file from disk, and blocks a disproportionate comment run. See
// .seed/agents/docs/quality-gate-hooks.md.
import { readFileSync, existsSync } from 'node:fs';
import { readStdin } from './lib/read-stdin.mjs';
import { planCommentRatioGate } from './lib/comment-ratio.mjs';
import { COMMENT_RATIO_CONFIG } from './lib/comment-ratio-config.mjs';

const PASS = '{}\n';

function main() {
  if (process.env.SEED_SKIP_COMMENT_GATE === '1') {
    process.stdout.write(PASS);
    return;
  }

  let payload;
  try {
    payload = JSON.parse(readStdin());
  } catch {
    process.stdout.write(PASS);
    return;
  }

  const filePath = payload?.tool_input?.file_path;
  if (!filePath || !existsSync(filePath)) {
    process.stdout.write(PASS);
    return;
  }

  let content;
  try {
    content = readFileSync(filePath, 'utf8');
  } catch {
    process.stdout.write(PASS);
    return;
  }

  const plan = planCommentRatioGate(filePath, content, COMMENT_RATIO_CONFIG);
  if (!plan.block) {
    process.stdout.write(PASS);
    return;
  }

  process.stdout.write(
    JSON.stringify({
      decision: 'block',
      reason: `${plan.reason} — shorten the comment to the why, per .claude/skills/code-comments/SKILL.md, or ask the maintainer to set SEED_SKIP_COMMENT_GATE=1.`,
    }) + '\n',
  );
}

main();
