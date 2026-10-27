/* eslint-disable */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { computeTreeSignature, readCachedSignature, writeCachedSignature } from './step-cache.mjs';

function git(args, cwd) {
  return execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
}

function makeRepo() {
  const repo = realpathSync.native(mkdtempSync(path.join(tmpdir(), 'gate-step-cache-')));
  git(['init', '-b', 'main'], repo);
  git(['config', 'user.email', 'test@example.com'], repo);
  git(['config', 'user.name', 'Test'], repo);
  git(['config', 'commit.gpgsign', 'false'], repo);
  writeFileSync(path.join(repo, 'README.md'), 'hello\n');
  git(['add', '-A'], repo);
  git(['commit', '-m', 'Initial'], repo);
  return repo;
}

test('computeTreeSignature is stable across calls when nothing changed', () => {
  const repo = makeRepo();
  try {
    assert.equal(computeTreeSignature(repo), computeTreeSignature(repo));
  } finally {
    rmSync(repo, { recursive: true, force: true });
  }
});

test('computeTreeSignature changes when an untracked file appears', () => {
  const repo = makeRepo();
  try {
    const before = computeTreeSignature(repo);
    writeFileSync(path.join(repo, 'new.txt'), 'x\n');
    assert.notEqual(computeTreeSignature(repo), before);
  } finally {
    rmSync(repo, { recursive: true, force: true });
  }
});

test('computeTreeSignature changes when HEAD moves, even with a clean tree', () => {
  const repo = makeRepo();
  try {
    const before = computeTreeSignature(repo);
    writeFileSync(path.join(repo, 'README.md'), 'hello again\n');
    git(['commit', '-am', 'Second'], repo);
    assert.notEqual(computeTreeSignature(repo), before);
  } finally {
    rmSync(repo, { recursive: true, force: true });
  }
});

test('computeTreeSignature returns null outside a git worktree', () => {
  const notARepo = realpathSync.native(mkdtempSync(path.join(tmpdir(), 'gate-step-cache-nogit-')));
  try {
    assert.equal(computeTreeSignature(notARepo), null);
  } finally {
    rmSync(notARepo, { recursive: true, force: true });
  }
});

test('readCachedSignature returns null when no cache file exists yet', () => {
  const repo = makeRepo();
  try {
    assert.equal(readCachedSignature(repo, 'test:scripts'), null);
  } finally {
    rmSync(repo, { recursive: true, force: true });
  }
});

test('writeCachedSignature then readCachedSignature round-trips', () => {
  const repo = makeRepo();
  try {
    writeCachedSignature(repo, 'test:scripts', 'abc:123');
    assert.equal(readCachedSignature(repo, 'test:scripts'), 'abc:123');
  } finally {
    rmSync(repo, { recursive: true, force: true });
  }
});

test('writeCachedSignature preserves other steps already in the cache', () => {
  const repo = makeRepo();
  try {
    writeCachedSignature(repo, 'test:scripts', 'abc:123');
    writeCachedSignature(repo, 'other-step', 'def:456');
    assert.equal(readCachedSignature(repo, 'test:scripts'), 'abc:123');
    assert.equal(readCachedSignature(repo, 'other-step'), 'def:456');
  } finally {
    rmSync(repo, { recursive: true, force: true });
  }
});
