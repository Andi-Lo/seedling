#!/usr/bin/env node
// Seedling's, overwritten on every apply -- local edits are lost. Project changes go to CLAUDE.md.
// Stop glue for the session-to-ticket binding recorded by seed-start.mjs: reads the hook event
// JSON from stdin and prints a `systemMessage` warning — never a blocking decision. Nothing forces
// seed-start to be run, so a missing binding is a nudge, not a wall. See
// .seed/agents/docs/quality-gate-hooks.md.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { ticketStatusReader } from './lib/seed-ticket.mjs';
import {
  SESSION_STORE_PATH,
  buildSessionWarning,
  markNudged,
  readSessionStore,
  resolveSessionId,
  writeSessionStore,
} from './lib/seed-session.mjs';

const PASS = '{}\n';

function readStdin() {
  try {
    return readFileSync(0, 'utf8');
  } catch {
    return '';
  }
}

function main() {
  let payload = {};
  try {
    payload = JSON.parse(readStdin()) ?? {};
  } catch {
    // A malformed payload still leaves the env-var fallback below, so keep going rather than
    // failing open on the one signal this hook exists to give.
  }

  const root = payload.cwd ?? process.cwd();
  const sessionId = payload.session_id ?? resolveSessionId(process.env);
  const storePath = path.join(root, SESSION_STORE_PATH);
  const store = readSessionStore(storePath);

  const { kind, message } = buildSessionWarning({
    sessionId,
    store,
    statusOf: ticketStatusReader(root),
  });

  if (!message) {
    process.stdout.write(PASS);
    return;
  }

  // Nudge an unbound session once, not on every turn end — a session that legitimately owns no
  // ticket should hear about seed:start once and then be left alone.
  if (kind === 'unbound') {
    writeSessionStore(storePath, markNudged(store, { sessionId, now: new Date().toISOString() }));
  }

  process.stdout.write(JSON.stringify({ systemMessage: message }) + '\n');
}

main();
