import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import {
  bumpVersion,
  createAnnotatedTag,
  formatVersion,
  isWorkingTreeClean,
  latestVersion,
  parseVersionTag,
} from './release.mjs';

function git(args, cwd) {
  return execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
}

function makeRepo() {
  const repo = realpathSync.native(mkdtempSync(path.join(tmpdir(), 'release-')));
  git(['init', '-b', 'master'], repo);
  git(['config', 'user.email', 'test@example.com'], repo);
  git(['config', 'user.name', 'Test'], repo);
  git(['config', 'commit.gpgsign', 'false'], repo);
  writeFileSync(path.join(repo, 'README.md'), 'Initial\n');
  git(['add', '-A'], repo);
  git(['commit', '-m', 'Initial'], repo);
  return repo;
}

test('parseVersionTag: parses vX.Y.Z, rejects anything else', () => {
  assert.deepEqual(parseVersionTag('v1.2.3'), { major: 1, minor: 2, patch: 3 });
  assert.equal(parseVersionTag('1.2.3'), null);
  assert.equal(parseVersionTag('v1.2'), null);
  assert.equal(parseVersionTag('template'), null);
});

test('formatVersion: round-trips parseVersionTag', () => {
  assert.equal(formatVersion({ major: 2, minor: 1, patch: 0 }), 'v2.1.0');
});

test('bumpVersion: bumps the requested field and resets lower ones', () => {
  const current = { major: 1, minor: 2, patch: 3 };
  assert.deepEqual(bumpVersion(current, 'patch'), { major: 1, minor: 2, patch: 4 });
  assert.deepEqual(bumpVersion(current, 'minor'), { major: 1, minor: 3, patch: 0 });
  assert.deepEqual(bumpVersion(current, 'major'), { major: 2, minor: 0, patch: 0 });
});

test('bumpVersion: starts from v0.0.0 when there is no current version', () => {
  assert.deepEqual(bumpVersion(null, 'patch'), { major: 0, minor: 0, patch: 1 });
});

test('bumpVersion: rejects an invalid bump type', () => {
  assert.throws(
    () => bumpVersion({ major: 1, minor: 0, patch: 0 }, 'sideways'),
    /Invalid bump type/,
  );
});

test('latestVersion: returns the highest vX.Y.Z tag, ignoring non-version tags', () => {
  const repo = makeRepo();
  try {
    for (const tag of ['v0.1.0', 'v1.10.0', 'v1.2.0', 'not-a-version']) {
      git(['tag', tag], repo);
    }
    assert.deepEqual(latestVersion(repo), { major: 1, minor: 10, patch: 0 });
  } finally {
    rmSync(repo, { recursive: true, force: true });
  }
});

test('latestVersion: returns null when no version tags exist', () => {
  const repo = makeRepo();
  try {
    assert.equal(latestVersion(repo), null);
  } finally {
    rmSync(repo, { recursive: true, force: true });
  }
});

test('isWorkingTreeClean: reflects uncommitted changes', () => {
  const repo = makeRepo();
  try {
    assert.equal(isWorkingTreeClean(repo), true);
    writeFileSync(path.join(repo, 'README.md'), 'changed\n');
    assert.equal(isWorkingTreeClean(repo), false);
  } finally {
    rmSync(repo, { recursive: true, force: true });
  }
});

test('createAnnotatedTag: creates an annotated tag with the given message', () => {
  const repo = makeRepo();
  try {
    createAnnotatedTag(repo, 'v1.0.0', 'v1.0.0: first release');
    const message = git(['tag', '-l', '--format=%(contents)', 'v1.0.0'], repo).trim();
    assert.equal(message, 'v1.0.0: first release');
  } finally {
    rmSync(repo, { recursive: true, force: true });
  }
});
