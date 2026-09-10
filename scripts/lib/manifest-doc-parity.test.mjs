// What this guards: the manifest requirement is invisible from inside the work that trips it.
// An agent adding a file under a monitored directory gets no signal until test:scripts -- the
// last of five Stop-gate steps -- fails, by which point seed:close has already committed. The
// only cheap defence is a statement co-located with the manifest itself (its own header
// comment, since the manifest owns the rule about its own shape -- see ADR 0009, which moved
// this rule out of a consumer-owned doc), and a statement drifts silently the moment
// MONITORED_DIRECTORIES grows an entry.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { MONITORED_DIRECTORIES } from './dist-manifest.mjs';

const repoRoot = path.resolve(import.meta.dirname, '..', '..');

function manifestSource() {
  return readFileSync(path.join(repoRoot, 'scripts', 'lib', 'dist-manifest.mjs'), 'utf8');
}

test('dist-manifest.mjs states the registration rule for every directory it monitors', () => {
  const doc = manifestSource();
  const unnamed = MONITORED_DIRECTORIES.filter((directory) => !doc.includes(directory));

  assert.deepEqual(
    unnamed,
    [],
    `dist-manifest.mjs's manifest-registration comment omits: ${unnamed.join(', ')}. An agent ` +
      'adding a file under one of these reads the rule as not applying to them, and finds out at the Stop gate instead.',
  );
});

test('dist-manifest.mjs names both tiers in its own registration rule', () => {
  const doc = manifestSource();
  const missing = ['`copy`', '`exclude`'].filter((fragment) => !doc.includes(fragment));

  assert.deepEqual(
    missing,
    [],
    `dist-manifest.mjs's manifest-registration comment is missing: ${missing.join(', ')}. Naming ` +
      'the directories without the tier to pick leaves the agent knowing it has a problem, not a fix.',
  );
});
