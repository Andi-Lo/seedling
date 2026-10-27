#!/usr/bin/env node
/* eslint-disable */
// PostToolUse glue for the Write|Edit hook in .claude/settings.json: reads the hook event JSON
// from stdin, and — only when this specific edit is the one introducing a `Status: done` or
// `Status: resolved` line into a ticket file — runs seed-check-ticket.mjs against the resulting
// file and turns a warning into a blocking decision. See .seed/agents/docs/quality-gate-hooks.md.
import { existsSync, readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { isTicketFilePath } from '../tracker.mjs';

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

  // Path matching lives in lib/seed-tracker.mjs, the canonical encoding for the `.seed/` bundle.
  // (An earlier version of this comment pointed at two more encodings inside .claude/settings.json
  // — the PreToolUse creation guard and the PostToolUse formatter's path case. Those were jq/grep
  // pipelines, and ADR 0002 replaced them with Node scripts that share .claude/hooks/lib/paths.mjs;
  // settings.json now carries no path patterns at all.)
  if (!isTicketFilePath(filePath)) {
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
    execFileSync(
      'node',
      [path.join(import.meta.dirname, '..', '..', 'seed.mjs'), 'check-ticket', filePath],
      { encoding: 'utf8' },
    );
    process.stdout.write(PASS);
  } catch (error) {
    const reason = `${error.stdout ?? ''}${error.stderr ?? ''}`.trim();
    process.stdout.write(JSON.stringify({ decision: 'block', reason }) + '\n');
  }
}

main();
