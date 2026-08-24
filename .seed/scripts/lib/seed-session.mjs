// The session-to-ticket binding: which ticket the current Claude Code session claimed via
// `seed-start.mjs`. Everything a session needs to know about itself lives here — the store's
// shape, the pipeline phases printed at claim time, and the decision the `Stop` gate makes from
// it. See docs/agents/issue-tracker.md.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { isResolvedStatus } from './seed-tracker.mjs';

// Repo-relative, gitignored: a binding is about one machine's one session, never shared history.
export const SESSION_STORE_PATH = path.join('.seed', '.sessions.json');

// The phases a piece of work moves through in this repo — `seed-start` prints the position so a
// cold-started agent knows what came before it and what has to come after.
export const PIPELINE_PHASES = ['grill', 'tickets', 'implement', 'close'];

const PRUNE_AFTER_DAYS = 14;

export function formatPipeline(currentPhase) {
  return PIPELINE_PHASES.map((phase) => (phase === currentPhase ? `[${phase}]` : phase)).join(
    ' -> ',
  );
}

// Claude Code exports the session id to every Bash tool call, and passes the same id to hooks as
// `session_id` — that pairing is what lets `seed-start` (a Bash command) and the `Stop` gate (a
// hook) agree on which session is which. Outside Claude Code there is no session, so everything
// shares one well-known key rather than failing.
export function resolveSessionId(env) {
  return env.CLAUDE_CODE_SESSION_ID || env.CLAUDE_SESSION_ID || 'local';
}

function withSession(store, sessionId, record) {
  return { ...store, sessions: { ...store.sessions, [sessionId]: record } };
}

export function bindSession(store, { sessionId, ticket, now }) {
  return withSession(store, sessionId, { ticket, claimedAt: now, updatedAt: now });
}

// Keyed by ticket rather than session id: the close may well run in a different session from the
// one that claimed it (a resumed session gets a new id), and the point is only to stop the gate
// nagging about a ticket that is now closed.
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

// The `Stop` gate's whole decision, as data. It never blocks — a missing binding means the agent
// forgot (or never needed) `seed:start`, which is a nudge, not a fault. `statusOf` reads the bound
// ticket's `Status:` and returns null when the file is gone.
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
