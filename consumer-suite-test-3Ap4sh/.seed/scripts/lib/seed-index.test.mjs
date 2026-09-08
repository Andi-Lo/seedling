// Covers the read-from-disk half of INDEX.md generation (buildIndexMarkdown's Feature/ticket
// reads, and writeIndex's on-disk write) — the pure formatting/bucketing rules it composes with
// are already covered by seed-tracker.test.mjs. The skip-when-unchanged behavior of writeIndex is
// the self-trigger guard tracker-lifecycle/04 relies on to stop the seed-ui watcher from
// retriggering itself when it writes INDEX.md into the very directory it watches — see that
// file's own comment.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { buildIndexMarkdown, writeIndex } from './seed-index.mjs';

function git(args, cwd) {
  return execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
}

function ticket({ title = 'Do the thing', status = 'ready-for-agent', blockedBy = 'none' } = {}) {
  return `---\nTitle: ${title}\nStatus: ${status}\nBlocked by: ${blockedBy}\n---\n\nbody\n`;
}

function makeRepo() {
  const repo = realpathSync.native(mkdtempSync(path.join(tmpdir(), 'seed-index-')));
  git(['init', '-b', 'main'], repo);
  git(['config', 'user.email', 'test@example.com'], repo);
  git(['config', 'user.name', 'Test'], repo);
  git(['config', 'commit.gpgsign', 'false'], repo);
  return repo;
}

function commitAll(repo, message) {
  git(['add', '-A'], repo);
  git(['commit', '-m', message], repo);
}

function cleanup(repo) {
  rmSync(repo, { recursive: true, force: true });
}

function seedDirFor(repo) {
  return path.join(repo, '.seed', 'issues');
}

test('buildIndexMarkdown reads every Feature directory and renders its tickets', () => {
  const repo = makeRepo();
  try {
    const seedDir = seedDirFor(repo);
    mkdirSync(path.join(seedDir, 'demo', 'issues'), { recursive: true });
    writeFileSync(
      path.join(seedDir, 'demo', 'issues', '01-first.md'),
      ticket({ title: 'First', status: 'ready-for-agent' }),
    );
    commitAll(repo, 'Add demo ticket');

    const { markdown, featureCount } = buildIndexMarkdown(seedDir, repo);
    assert.equal(featureCount, 1);
    assert.match(markdown, /\*\*demo\*\* — 0\/1 done/);
    assert.match(markdown, /01 — First — ready-for-agent/);
  } finally {
    cleanup(repo);
  }
});

test('buildIndexMarkdown reads a Feature with no spec.md as State: effort (the default bucket rules)', () => {
  const repo = makeRepo();
  try {
    const seedDir = seedDirFor(repo);
    mkdirSync(path.join(seedDir, 'demo', 'issues'), { recursive: true });
    writeFileSync(path.join(seedDir, 'demo', 'issues', '01-first.md'), ticket({ status: 'done' }));
    commitAll(repo, 'Add demo ticket');

    // An all-terminal effort buckets as done, not parked — see computeBucket. No spec.md at all
    // still falls back to 'effort' (readFeatureState's documented tolerance).
    const { markdown } = buildIndexMarkdown(seedDir, repo);
    assert.match(markdown, /## Done\n\n- \*\*demo\*\*/);
  } finally {
    cleanup(repo);
  }
});

test('writeIndex writes .seed/issues/INDEX.md the first time', () => {
  const repo = makeRepo();
  try {
    const seedDir = seedDirFor(repo);
    mkdirSync(path.join(seedDir, 'demo', 'issues'), { recursive: true });
    writeFileSync(path.join(seedDir, 'demo', 'issues', '01-first.md'), ticket());
    commitAll(repo, 'Add demo ticket');

    const result = writeIndex({ seedDir, root: repo });
    assert.equal(result.wrote, true);
    assert.match(readFileSync(path.join(seedDir, 'INDEX.md'), 'utf8'), /demo/);
  } finally {
    cleanup(repo);
  }
});

test('writeIndex skips the write when the rendered markdown is unchanged — the self-trigger guard', () => {
  const repo = makeRepo();
  try {
    const seedDir = seedDirFor(repo);
    mkdirSync(path.join(seedDir, 'demo', 'issues'), { recursive: true });
    writeFileSync(path.join(seedDir, 'demo', 'issues', '01-first.md'), ticket());
    commitAll(repo, 'Add demo ticket');

    const first = writeIndex({ seedDir, root: repo });
    assert.equal(first.wrote, true);

    // Nothing under seedDir changed since — a second call (what the seed-ui watcher's own write
    // of INDEX.md would trigger, since INDEX.md lives inside the watched tree) must not write
    // again, or the watcher would retrigger itself forever.
    const indexPath = path.join(seedDir, 'INDEX.md');
    const contentBefore = readFileSync(indexPath, 'utf8');
    const second = writeIndex({ seedDir, root: repo });
    assert.equal(second.wrote, false);
    assert.equal(readFileSync(indexPath, 'utf8'), contentBefore);
  } finally {
    cleanup(repo);
  }
});

test('writeIndex writes again once a genuine ticket edit changes what would render', () => {
  const repo = makeRepo();
  try {
    const seedDir = seedDirFor(repo);
    const ticketPath = path.join(seedDir, 'demo', 'issues', '01-first.md');
    mkdirSync(path.join(seedDir, 'demo', 'issues'), { recursive: true });
    writeFileSync(ticketPath, ticket({ status: 'needs-triage' }));
    commitAll(repo, 'Add demo ticket');
    writeIndex({ seedDir, root: repo });
    assert.match(
      readFileSync(path.join(seedDir, 'INDEX.md'), 'utf8'),
      /## Parked\n\n- \*\*demo\*\*/,
    );

    // The human triage path this ticket exists for: hand-editing Status: on disk. A single-ticket
    // Feature moves from parked (needs-triage, nothing actionable) to done (wontfix is terminal).
    writeFileSync(ticketPath, ticket({ status: 'wontfix' }));
    const result = writeIndex({ seedDir, root: repo });
    assert.equal(result.wrote, true);
    assert.match(
      readFileSync(path.join(seedDir, 'INDEX.md'), 'utf8'),
      /## Done\n\n- \*\*demo\*\* — 1\/1 done/,
    );
  } finally {
    cleanup(repo);
  }
});
