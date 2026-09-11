// Seedling's, overwritten on every apply -- local edits are lost. Project changes go to CLAUDE.md.
// The session-to-ticket binding claimed via `seed-start.mjs`. See .seed/agents/docs/issue-tracker.md.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { isResolvedStatus } from './seed-tracker.mjs';

// Repo-relative, gitignored: a binding is about one machine's one session, never shared history.
export const SESSION_STORE_PATH = path.join('.seed', '.sessions.json');

export const PIPELINE_PHASES = ['grill', 'tickets', 'implement', 'close'];

const PRUNE_AFTER_DAYS = 14;

export function formatPipeline(currentPhase) {
  return PIPELINE_PHASES.map((phase) => (phase === currentPhase ? `[${phase}]` : phase)).join(
    ' -> ',
  );
}

// Claude Code passes the same session id to Bash tool calls and to hooks as `session_id`, which
// is what lets `seed-start` and the `Stop` gate agree on which session is which. Outside Claude
// Code there is no session id, so everything shares one well-known key.
export function resolveSessionId(env) {
  return env.CLAUDE_CODE_SESSION_ID || env.CLAUDE_SESSION_ID || 'local';
}

function withSession(store, sessionId, record) {
  return { ...store, sessions: { ...store.sessions, [sessionId]: record } };
}

// `baseline` is the tree's dirty paths at claim time (see dirtyPaths in seed-git.mjs), read back
// by seed-close.mjs to scope what it stages — see ticket-closure/05. Defaults to `[]` for a caller
// that doesn't pass one, so a ticket claimed before this field existed reads as "nothing withheld,"
// the same as today's unscoped behaviour.
export function bindSession(store, { sessionId, ticket, now, baseline = [] }) {
  return withSession(store, sessionId, { ticket, claimedAt: now, updatedAt: now, baseline });
}

// The baseline recorded for whichever session holds (or held) the claim on this ticket — read by
// ticket, not session id, for the same reason closeBinding is: a resumed session claims under a
// new id, so the close may run under a different session than the one that claimed it.
export function baselineForTicket(store, ticket) {
  const record = Object.values(store.sessions ?? {}).find((entry) => entry.ticket === ticket);
  return record?.baseline ?? [];
}

// Keyed by ticket, not session id: a resumed session gets a new id, so the close may run under a
// different session than the one that claimed it.
export function closeBinding(store, { ticket, now }) {
  const entry = Object.entries(store.sessions).find(([, record]) => record.ticket === ticket);
  if (!entry) return store;
  const [sessionId, record] = entry;
  return withSession(store, sessionId, { ...record, closedAt: now, updatedAt: now });
}

export function markNudged(store, { sessionId, now }) {
  return withSession(store, sessionId, { nudgedAt: now, updatedAt: now });
}

export function pruneSessions(store, now) {
  const cutoff = Date.parse(now) - PRUNE_AFTER_DAYS * 24 * 60 * 60 * 1000;
  const sessions = Object.fromEntries(
    Object.entries(store.sessions).filter(([, record]) => Date.parse(record.updatedAt) >= cutoff),
  );
  return { ...store, sessions };
}

// Never blocks: a missing binding means the agent forgot (or never needed) `seed:start`, which is
// a nudge, not a fault. `statusOf` returns null when the bound ticket's file is gone.
export function buildSessionWarning({ sessionId, store, statusOf }) {
  const silent = { kind: null, message: null };
  const record = store.sessions[sessionId];

  if (!record) {
    return {
      kind: 'unbound',
      message:
        'No ticket is bound to this session. If you are working a ticket, run ' +
        '`npm run seed:start -- <ticket-path>` so closing it can be a single command.',
    };
  }

  if (!record.ticket) return silent;

  const status = statusOf(record.ticket);
  if (status === null || isResolvedStatus(status)) return silent;

  return {
    kind: 'open',
    message:
      `Ticket ${record.ticket} is still open (Status: ${status}). Close it with ` +
      `\`npm run seed:close -- ${record.ticket}\` once the work is done.`,
  };
}

export function findLiveForeignClaim(store, sessionId) {
  const entry = Object.entries(store.sessions ?? {}).find(
    ([id, record]) => id !== sessionId && record.ticket && !record.closedAt,
  );
  return entry ? entry[1].ticket : null;
}

export function readSessionStore(filePath) {
  try {
    const parsed = JSON.parse(readFileSync(filePath, 'utf8'));
    return parsed?.sessions ? parsed : { sessions: {} };
  } catch {
    return { sessions: {} };
  }
}

export function writeSessionStore(filePath, store) {
  const dir = path.dirname(filePath);
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
  writeFileSync(filePath, JSON.stringify(store, null, 2) + '\n');
}
