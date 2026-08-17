#!/usr/bin/env node
// PostToolUse glue for the Write|Edit hook in .claude/settings.json: reads the hook event JSON
// from stdin, and — only when this specific edit is the one introducing a `Status: done` or
// `Status: resolved` line into a ticket file — runs seed-check-ticket.mjs against the resulting
// file and turns a warning into a blocking decision. See docs/agents/quality-gate-hooks.md.
import { existsSync, readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const PASS = '{}\n';

function readStdin() {
  try {
    return readFileSync(0, 'utf8');
  } catch {
    return '';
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

  const filePath = payload?.tool_input?.file_path;
  if (!filePath || !existsSync(filePath)) {
    process.stdout.write(PASS);
    return;
  }

  // Keep this pattern in sync with the two other ticket-path encodings in .claude/settings.json
  // (the PreToolUse creation guard and the PostToolUse formatter's path case) — each runs in a
  // different context (grep/case vs. JS regex) so there's no single shared source of truth.
  const normalized = filePath.replace(/\\/g, '/');
  if (!/(^|\/)\.seed\/issues\/[^/]+\/issues\/[^/]+\.md$/.test(normalized)) {
    process.stdout.write(PASS);
    return;
  }

  // Edit tool_input carries `new_string` (the hunk being written); Write carries `content` (the
  // whole file). Either way, checking THIS value (not the file on disk) is what scopes the hook
  // to edits that introduce the status line, rather than any edit to an already-drifted file.
  const newContent = payload.tool_input.new_string ?? payload.tool_input.content ?? '';
  if (!/^Status: (done|resolved)\s*$/m.test(newContent)) {
    process.stdout.write(PASS);
    return;
  }

  try {
    execFileSync('node', ['.seed/scripts/seed-check-ticket.mjs', filePath], { encoding: 'utf8' });
    process.stdout.write(PASS);
  } catch (error) {
    const reason = `${error.stdout ?? ''}${error.stderr ?? ''}`.trim();
    process.stdout.write(JSON.stringify({ decision: 'block', reason }) + '\n');
  }
}

main();
