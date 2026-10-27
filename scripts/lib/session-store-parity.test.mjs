// Maintainer-side guard, not part of either shipped bundle: `.claude/hooks/lib/session-store.mjs`
// and `.claude/skills/seed/scripts/tracker/session/session.mjs` each carry their own copy of session-store reading and
// session-id resolution, deliberately — they ship as separately copyable bundles (see
// .claude/hooks/lib/paths.mjs, mirroring the same rationale as ticket-path-parity.test.mjs and
// node-version-parity.test.mjs). This test is what makes that duplication safe.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import {
  readSessionStore as hookReader,
  resolveSessionId as hookResolver,
} from '../../.claude/hooks/lib/session-store.mjs';
import {
  readSessionStore as trackerReader,
  resolveSessionId as trackerResolver,
} from '../../.claude/skills/seed/scripts/tracker/session/session.mjs';

test('both bundles resolve the session id identically', () => {
  const cases = [
    { CLAUDE_CODE_SESSION_ID: 'abc', CLAUDE_SESSION_ID: 'def' },
    { CLAUDE_SESSION_ID: 'def' },
    {},
  ];
  for (const env of cases) {
    assert.equal(
      hookResolver(env),
      trackerResolver(env),
      `disagreement on resolveSessionId(${JSON.stringify(env)}) — the two copies have drifted`,
    );
  }
});

test('both bundles read a session store identically', () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'session-store-parity-'));
  try {
    const missing = path.join(dir, 'missing.json');
    assert.deepEqual(hookReader(missing), trackerReader(missing));

    const malformed = path.join(dir, 'bad.json');
    writeFileSync(malformed, 'not json');
    assert.deepEqual(hookReader(malformed), trackerReader(malformed));

    const valid = path.join(dir, 'sessions.json');
    writeFileSync(valid, JSON.stringify({ sessions: { s1: { ticket: 'a.md' } } }));
    assert.deepEqual(hookReader(valid), trackerReader(valid));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
