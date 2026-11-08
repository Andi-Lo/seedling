/* eslint-disable */
// The session-to-ticket binding claimed via `seed.mjs start`. See .claude/skills/seed/docs/issue-tracker.md.
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { isResolvedStatus } from '../tracker.mjs';
import { ensureSelfIgnoringDir, LOCAL_STATE_DIR } from '../local-state.mjs';

// Repo-relative local state: a binding is about one machine's one session, never shared history.
export const SESSION_STORE_PATH = path.join(LOCAL_STATE_DIR, 'sessions.json');

export const PIPELINE_PHASES = ['grill', 'tickets', 'implement', 'close'];

const PRUNE_AFTER_DAYS = 14;

export function formatPipeline(currentPhase) {
  return PIPELINE_PHASES.map((phase) => (phase === currentPhase ? `[${phase}]` : phase)).join(
    ' -> ',
  );
}

/**
 * Names the session a command or hook call belongs to, so `seed-start` and the `Stop` gate agree
 * on which session is which.
 *
 * The first of these that is set wins: `SEED_SESSION_ID`, which a host without Claude Code's
 * variables exports to the Bash tool and to every hook call; `payloadSessionId`, the `session_id`
 * of a hook payload, which names the session directly and so outranks variables a child process
 * inherited; `CLAUDE_CODE_SESSION_ID`; `CLAUDE_SESSION_ID`. Commands run from the Bash tool pass
 * no payload. With none set, every caller shares the key `'local'`.
 */
export function resolveSessionId(env, payloadSessionId) {
  return (
    env.SEED_SESSION_ID ||
    payloadSessionId ||
    env.CLAUDE_CODE_SESSION_ID ||
    env.CLAUDE_SESSION_ID ||
    'local'
  );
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

export function pruneSessions(store, now) {
  const cutoff = Date.parse(now) - PRUNE_AFTER_DAYS * 24 * 60 * 60 * 1000;
  const sessions = Object.fromEntries(
    Object.entries(store.sessions).filter(([, record]) => Date.parse(record.updatedAt) >= cutoff),
  );
  return { ...store, sessions };
}

// Never blocks, and says nothing without a binding: work outside a ticket is normal, and the
// reminder must read the same however often the Stop hook runs. `statusOf` returns null when the
// bound ticket's file is gone.
export function buildSessionWarning({ sessionId, store, statusOf }) {
  const silent = { kind: null, message: null };
  const record = store.sessions[sessionId];

  if (!record?.ticket) return silent;

  const status = statusOf(record.ticket);
  if (status === null || isResolvedStatus(status)) return silent;

  return {
    kind: 'open',
    message:
      `Ticket ${record.ticket} is still open (Status: ${status}). Close it with ` +
      `\`npm run seed:close -- ${record.ticket}\` once the work is done.`,
  };
}

export function boundTicket(store, sessionId) {
  const record = store.sessions?.[sessionId];
  return record?.ticket && !record.closedAt ? record.ticket : null;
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
  ensureSelfIgnoringDir(path.dirname(filePath));
  writeFileSync(filePath, JSON.stringify(store, null, 2) + '\n');
}
