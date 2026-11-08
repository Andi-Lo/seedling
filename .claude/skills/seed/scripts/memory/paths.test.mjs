/* eslint-disable */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isStale, markStale, matchesPaths } from './paths.mjs';

const FILES = ['scripts/lib/dist-apply.mjs', 'README.md'];

test('a file matches a lesson when any of its globs matches', () => {
  assert.ok(matchesPaths(['docs/**', 'scripts/lib/*.mjs'], 'scripts/lib/dist-apply.mjs'));
  assert.ok(!matchesPaths(['scripts/*.mjs'], 'scripts/lib/dist-apply.mjs'));
});

test('a lesson is stale only when it names files and the tree holds none of them', () => {
  assert.equal(isStale(['scripts/lib/dist-apply.mjs'], FILES), false);
  assert.equal(isStale(['.claude/hooks/lib/**', 'seed-start.mjs'], FILES), true);
  assert.equal(isStale(['gone.mjs', 'README.md'], FILES), false);
  assert.equal(isStale([], FILES), false);
});

test('markStale lists the tree only when a lesson has paths', () => {
  let listed = 0;
  const listFiles = () => {
    listed += 1;
    return FILES;
  };
  assert.deepEqual(
    markStale([{ paths: [] }], listFiles).map((entry) => entry.stale),
    [false],
  );
  assert.equal(listed, 0);
  assert.deepEqual(
    markStale([{ paths: ['gone.mjs'] }, { paths: ['README.md'] }], listFiles).map(
      (entry) => entry.stale,
    ),
    [true, false],
  );
  assert.equal(listed, 1);
});

test('a tree that cannot be listed marks nothing stale', () => {
  const failing = () => {
    throw new Error('not a git repository');
  };
  assert.deepEqual(
    markStale([{ paths: ['gone.mjs'] }], failing).map((entry) => entry.stale),
    [false],
  );
});
