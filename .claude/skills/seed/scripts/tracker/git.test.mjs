/* eslint-disable */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import { lastActivityTimestamp, repoRoot } from './git.mjs';

// These tests exercise `lastActivityTimestamp` against this repo's own, already-existing git
// history — the seam is the function boundary (a path/cwd in, a timestamp or null out), not a
// mock of `git` itself, so there is no need to fabricate commits to cover it.

const root = repoRoot(process.cwd());

test('lastActivityTimestamp returns a unix-seconds timestamp for a path with real commit history', () => {
  const timestamp = lastActivityTimestamp(root, 'package.json');
  assert.equal(typeof timestamp, 'number');
  assert.ok(timestamp > 0);
  assert.ok(Number.isInteger(timestamp));
});

test('lastActivityTimestamp returns null for a path that was never committed', () => {
  assert.equal(lastActivityTimestamp(root, 'no-such-file-ever-committed-xyz.md'), null);
});

test('lastActivityTimestamp returns null (fails open) when cwd is not a git repository', () => {
  assert.equal(lastActivityTimestamp(os.tmpdir(), 'package.json'), null);
});
