import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findLiveForeignClaim } from './foreign-claim.mjs';

test('no store file (empty sessions map) has no foreign claim', () => {
  assert.equal(findLiveForeignClaim({ sessions: {} }, 's1'), null);
});

test('a store missing the sessions key entirely has no foreign claim', () => {
  assert.equal(findLiveForeignClaim({}, 's1'), null);
});

test('an own-session claim is not foreign', () => {
  const store = { sessions: { s1: { ticket: 'a.md', claimedAt: 'now' } } };
  assert.equal(findLiveForeignClaim(store, 's1'), null);
});

test('a closed foreign claim is not live', () => {
  const store = {
    sessions: { s2: { ticket: 'a.md', claimedAt: 'now', closedAt: 'later' } },
  };
  assert.equal(findLiveForeignClaim(store, 's1'), null);
});

test('a live foreign claim names its ticket', () => {
  const store = { sessions: { s2: { ticket: 'a.md', claimedAt: 'now' } } };
  assert.equal(findLiveForeignClaim(store, 's1'), 'a.md');
});

test('a nudge-only entry (no ticket) from another session is not a claim', () => {
  const store = { sessions: { s2: { nudgedAt: 'now', updatedAt: 'now' } } };
  assert.equal(findLiveForeignClaim(store, 's1'), null);
});
