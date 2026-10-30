/* eslint-disable */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import {
  PIPELINE_PHASES,
  baselineForTicket,
  bindSession,
  buildSessionWarning,
  closeBinding,
  findLiveForeignClaim,
  formatPipeline,
  pruneSessions,
  readSessionStore,
  resolveSessionId,
  writeSessionStore,
} from './session.mjs';

const NOW = '2026-08-24T12:00:00.000Z';

test('PIPELINE_PHASES names the four phases in order', () => {
  assert.deepEqual(PIPELINE_PHASES, ['grill', 'tickets', 'implement', 'close']);
});

test('formatPipeline brackets the current phase', () => {
  assert.equal(formatPipeline('implement'), 'grill -> tickets -> [implement] -> close');
});

test('formatPipeline brackets nothing for an unknown phase', () => {
  assert.equal(formatPipeline('nonsense'), 'grill -> tickets -> implement -> close');
});

test('resolveSessionId prefers CLAUDE_CODE_SESSION_ID', () => {
  assert.equal(
    resolveSessionId({ CLAUDE_CODE_SESSION_ID: 'abc', CLAUDE_SESSION_ID: 'def' }),
    'abc',
  );
});

test('resolveSessionId falls back to CLAUDE_SESSION_ID, then to "local"', () => {
  assert.equal(resolveSessionId({ CLAUDE_SESSION_ID: 'def' }), 'def');
  assert.equal(resolveSessionId({}), 'local');
});

test('resolveSessionId prefers SEED_SESSION_ID over every host id', () => {
  assert.equal(
    resolveSessionId(
      { SEED_SESSION_ID: 'seed', CLAUDE_CODE_SESSION_ID: 'abc', CLAUDE_SESSION_ID: 'def' },
      'payload',
    ),
    'seed',
  );
});

test('resolveSessionId takes a payload session id ahead of the Claude variables and before "local"', () => {
  assert.equal(resolveSessionId({ CLAUDE_CODE_SESSION_ID: 'abc' }, 'payload'), 'payload');
  assert.equal(resolveSessionId({}, 'payload'), 'payload');
  assert.equal(resolveSessionId({ SEED_SESSION_ID: '' }, undefined), 'local');
});

test('bindSession records the ticket, claim time, and drops a prior nudge marker', () => {
  const store = { sessions: { s1: { nudgedAt: NOW, updatedAt: NOW } } };
  const next = bindSession(store, { sessionId: 's1', ticket: 'a.md', now: NOW });
  assert.deepEqual(next.sessions.s1, {
    ticket: 'a.md',
    claimedAt: NOW,
    updatedAt: NOW,
    baseline: [],
  });
});

test('bindSession records the claim-time baseline when one is given', () => {
  const store = { sessions: {} };
  const next = bindSession(store, {
    sessionId: 's1',
    ticket: 'a.md',
    now: NOW,
    baseline: ['peer-draft.md'],
  });
  assert.deepEqual(next.sessions.s1.baseline, ['peer-draft.md']);
});

test('bindSession does not mutate the store it is given', () => {
  const store = { sessions: {} };
  bindSession(store, { sessionId: 's1', ticket: 'a.md', now: NOW });
  assert.deepEqual(store, { sessions: {} });
});

test('baselineForTicket reads the baseline of whichever session holds the ticket', () => {
  const store = {
    sessions: { s1: { ticket: 'a.md', claimedAt: NOW, baseline: ['peer-draft.md'] } },
  };
  assert.deepEqual(baselineForTicket(store, 'a.md'), ['peer-draft.md']);
});

test('baselineForTicket defaults to empty for a ticket with no recorded baseline', () => {
  assert.deepEqual(baselineForTicket({ sessions: {} }, 'a.md'), []);
  const legacy = { sessions: { s1: { ticket: 'a.md', claimedAt: NOW } } };
  assert.deepEqual(baselineForTicket(legacy, 'a.md'), []);
});

test('closeBinding stamps closedAt on the session that owns the ticket', () => {
  const store = { sessions: { s1: { ticket: 'a.md', claimedAt: NOW, updatedAt: NOW } } };
  const next = closeBinding(store, { ticket: 'a.md', now: '2026-08-25T00:00:00.000Z' });
  assert.equal(next.sessions.s1.closedAt, '2026-08-25T00:00:00.000Z');
});

test('closeBinding is a no-op when no session claimed the ticket', () => {
  const store = { sessions: { s1: { ticket: 'other.md', claimedAt: NOW, updatedAt: NOW } } };
  assert.deepEqual(closeBinding(store, { ticket: 'a.md', now: NOW }), store);
});

test('pruneSessions drops entries untouched for more than 14 days', () => {
  const store = {
    sessions: {
      stale: { ticket: 'a.md', updatedAt: '2026-08-01T00:00:00.000Z' },
      fresh: { ticket: 'b.md', updatedAt: '2026-08-20T00:00:00.000Z' },
    },
  };
  assert.deepEqual(Object.keys(pruneSessions(store, NOW).sessions), ['fresh']);
});

test('buildSessionWarning stays silent when the session has no record at all', () => {
  const result = buildSessionWarning({
    sessionId: 's1',
    store: { sessions: {} },
    statusOf: () => null,
  });
  assert.deepEqual(result, { kind: null, message: null });
});

test('buildSessionWarning reminds when the bound ticket is still open', () => {
  const result = buildSessionWarning({
    sessionId: 's1',
    store: { sessions: { s1: { ticket: 'a.md', claimedAt: NOW, updatedAt: NOW } } },
    statusOf: () => 'claimed',
  });
  assert.equal(result.kind, 'open');
  assert.match(result.message, /a\.md/);
  assert.match(result.message, /seed:close/);
});

test('buildSessionWarning stays silent once the bound ticket reached a terminal status', () => {
  for (const status of ['done', 'resolved', 'wontfix', 'superseded']) {
    const result = buildSessionWarning({
      sessionId: 's1',
      store: { sessions: { s1: { ticket: 'a.md', claimedAt: NOW, updatedAt: NOW } } },
      statusOf: () => status,
    });
    assert.deepEqual(result, { kind: null, message: null }, `expected silence for ${status}`);
  }
});

test('buildSessionWarning stays silent when the bound ticket file has gone missing', () => {
  const result = buildSessionWarning({
    sessionId: 's1',
    store: { sessions: { s1: { ticket: 'gone.md', claimedAt: NOW, updatedAt: NOW } } },
    statusOf: () => null,
  });
  assert.deepEqual(result, { kind: null, message: null });
});

test('findLiveForeignClaim ignores an empty store', () => {
  assert.equal(findLiveForeignClaim({ sessions: {} }, 's1'), null);
});

test("findLiveForeignClaim ignores the caller's own claim", () => {
  const store = { sessions: { s1: { ticket: 'a.md', claimedAt: NOW } } };
  assert.equal(findLiveForeignClaim(store, 's1'), null);
});

test('findLiveForeignClaim ignores a closed foreign claim', () => {
  const store = { sessions: { s2: { ticket: 'a.md', claimedAt: NOW, closedAt: NOW } } };
  assert.equal(findLiveForeignClaim(store, 's1'), null);
});

test("findLiveForeignClaim names a live foreign claim's ticket", () => {
  const store = { sessions: { s2: { ticket: 'a.md', claimedAt: NOW } } };
  assert.equal(findLiveForeignClaim(store, 's1'), 'a.md');
});

test('readSessionStore returns an empty store for a missing or unparseable file', () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'seed-session-'));
  try {
    const filePath = path.join(dir, 'sessions.json');
    assert.deepEqual(readSessionStore(filePath), { sessions: {} });
    writeFileSync(filePath, 'not json');
    assert.deepEqual(readSessionStore(filePath), { sessions: {} });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('writeSessionStore round-trips through readSessionStore, creating the directory', () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'seed-session-'));
  try {
    const filePath = path.join(dir, 'nested', 'sessions.json');
    const store = bindSession({ sessions: {} }, { sessionId: 's1', ticket: 'a.md', now: NOW });
    writeSessionStore(filePath, store);
    assert.deepEqual(readSessionStore(filePath), store);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
