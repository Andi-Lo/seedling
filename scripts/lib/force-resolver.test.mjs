import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createForceResolver } from './force-resolver.mjs';

test('createForceResolver with no paths overwrites conflict and collision, keeps kept', () => {
  const resolve = createForceResolver([], ['a.md', 'b.md', 'c.md']);
  assert.equal(resolve({ path: 'a.md', outcome: 'conflict' }), 'overwrite');
  assert.equal(resolve({ path: 'b.md', outcome: 'collision' }), 'overwrite');
  assert.equal(resolve({ path: 'c.md', outcome: 'kept' }), 'keep');
});

test('createForceResolver with named paths overwrites only those, whatever their outcome', () => {
  const resolve = createForceResolver(['a.md', 'c.md'], ['a.md', 'b.md', 'c.md']);
  assert.equal(resolve({ path: 'a.md', outcome: 'conflict' }), 'overwrite');
  assert.equal(resolve({ path: 'b.md', outcome: 'collision' }), 'keep');
  assert.equal(resolve({ path: 'c.md', outcome: 'kept' }), 'overwrite');
});

test('createForceResolver throws naming every path not among the unresolved ones, without building a resolver', () => {
  assert.throws(
    () => createForceResolver(['a.md', 'missing.md'], ['a.md', 'b.md']),
    /missing\.md.*not a conflict, collision, kept, or orphaned file — nothing changed/,
  );
});

test('createForceResolver throws for a path already updated or not shipped, same as one never named', () => {
  // The caller passes only the plan's conflict/collision/kept paths as `unresolvedPaths` —
  // an already-`updated` or never-shipped path is absent from that list either way, so it
  // reads identically to a typo from this function's point of view.
  assert.throws(() => createForceResolver(['already-updated.md'], []), /already-updated\.md/);
});
