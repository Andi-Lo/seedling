// Maintainer-only, for the same reason the other *-parity.test.mjs files stay home: a consumer
// owns their docs/agents/writing.md and is free to rewrite the paragraph this asserts against.
//
// What this guards: the manifest requirement is invisible from inside the work that trips it.
// An agent adding a file under a monitored directory gets no signal until test:scripts -- the
// last of five Stop-gate steps -- fails, by which point seed:close has already committed. The
// only cheap defence is a statement in docs/agents/writing.md, which CLAUDE.md points every
// session at, and a statement drifts silently the moment MONITORED_DIRECTORIES grows an entry.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { MONITORED_DIRECTORIES } from './dist-manifest.mjs';

const repoRoot = path.resolve(import.meta.dirname, '..', '..');

function writingMd() {
  return readFileSync(path.join(repoRoot, 'docs', 'agents', 'writing.md'), 'utf8');
}

test('docs/agents/writing.md names every directory the manifest check monitors', () => {
  const doc = writingMd();
  const unnamed = MONITORED_DIRECTORIES.filter((directory) => !doc.includes(directory));

  assert.deepEqual(
    unnamed,
    [],
    `docs/agents/writing.md's manifest rule omits: ${unnamed.join(', ')}. An agent adding a file ` +
      'under one of these reads the rule as not applying to them, and finds out at the Stop gate instead.',
  );
});

test('docs/agents/writing.md points at the manifest by path and names both tiers', () => {
  const doc = writingMd();
  const missing = ['scripts/lib/dist-manifest.mjs', '`copy`', '`exclude`'].filter(
    (fragment) => !doc.includes(fragment),
  );

  assert.deepEqual(
    missing,
    [],
    `docs/agents/writing.md's manifest rule is missing: ${missing.join(', ')}. Naming the ` +
      'directories without the file to edit and the tier to pick leaves the agent knowing it has a problem, not a fix.',
  );
});
