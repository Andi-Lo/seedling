// Maintainer-side guard, not part of the shipped bundle: the manifest hard-codes the memory
// marker's shipped content as a literal, while `seed-memory-state.mjs` renders that same content
// from `formatStateFile` at runtime. Two places, one format. This test is what makes that safe.
//
// The stakes are higher than a normal drift check. `dist-apply` tells an untouched config-class
// file from an edited one by comparing the consumer's copy against the hash it recorded, and
// treats any difference as the consumer's own edit. So a stub that differs from what
// `seed:memory-state` writes, by as little as a trailing newline, makes every untouched
// consumer's marker look hand-edited, and a later change to the shipped default reports `kept`
// instead of `default-changed`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  formatStateFile,
  DEFAULT_MEMORY_STATE,
} from '../../.claude/skills/seed/scripts/memory/state.mjs';
import { MANIFEST } from './dist-manifest.mjs';

const MARKER_PATH = '.seed/memory/state.json';

test('the shipped memory marker is byte-identical to what seed:memory-state would write', () => {
  assert.equal(
    MANIFEST.stub[MARKER_PATH],
    formatStateFile(DEFAULT_MEMORY_STATE),
    `${MARKER_PATH}'s stub has drifted from formatStateFile — a consumer's untouched marker would ` +
      'read as locally edited and apply would skip it from then on',
  );
});

test('the shipped memory marker is the off state', () => {
  assert.equal(
    JSON.parse(MANIFEST.stub[MARKER_PATH]).state,
    'inactive',
    'the feature ships off — see .claude/rules/seedling.md, docs/agents/memory.md, and the spec',
  );
});
