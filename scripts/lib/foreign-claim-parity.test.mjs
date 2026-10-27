// Maintainer-side guard, not part of either shipped bundle: `.claude/hooks/lib/foreign-claim.mjs`
// and `.claude/skills/seed/scripts/tracker/session/session.mjs` each carry their own copy of live-foreign-claim
// detection, deliberately — they ship as separately copyable bundles (see
// .claude/hooks/lib/paths.mjs, mirroring the same rationale as ticket-path-parity.test.mjs,
// node-version-parity.test.mjs, and session-store-parity.test.mjs). This test is what makes that
// duplication safe.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findLiveForeignClaim as hookVersion } from '../../.claude/hooks/lib/foreign-claim.mjs';
import { findLiveForeignClaim as trackerVersion } from '../../.claude/skills/seed/scripts/tracker/session/session.mjs';

const CASES = [
  ['empty store', { sessions: {} }, 's1'],
  ['store missing the sessions key', {}, 's1'],
  ['own-session claim', { sessions: { s1: { ticket: 'a.md', claimedAt: 'now' } } }, 's1'],
  [
    'closed foreign claim',
    { sessions: { s2: { ticket: 'a.md', claimedAt: 'now', closedAt: 'later' } } },
    's1',
  ],
  ['live foreign claim', { sessions: { s2: { ticket: 'a.md', claimedAt: 'now' } } }, 's1'],
  ['nudge-only entry from another session', { sessions: { s2: { nudgedAt: 'now' } } }, 's1'],
];

test('both bundles agree on every foreign-claim case', () => {
  for (const [label, store, sessionId] of CASES) {
    assert.equal(
      hookVersion(store, sessionId),
      trackerVersion(store, sessionId),
      `disagreement on ${label} — the two copies have drifted`,
    );
  }
});
