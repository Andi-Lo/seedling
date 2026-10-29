import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { releaseRepo } from './release-flow.mjs';

function git(args, cwd) {
  return execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
}

function makeRepo() {
  const repo = realpathSync.native(mkdtempSync(path.join(tmpdir(), 'release-flow-')));
  git(['init', '-b', 'master'], repo);
  git(['config', 'user.email', 'test@example.com'], repo);
  git(['config', 'user.name', 'Test'], repo);
  git(['config', 'commit.gpgsign', 'false'], repo);
  writeFileSync(path.join(repo, 'README.md'), 'Initial\n');
  git(['add', '-A'], repo);
  git(['commit', '-m', 'Initial'], repo);
  git(['tag', '-a', 'v1.0.0', '-m', 'v1.0.0: first'], repo);
  return repo;
}

const tags = (repo) => git(['tag', '-l'], repo).trim().split('\n');

async function withRepo(run) {
  const repo = makeRepo();
  try {
    return await run(repo);
  } finally {
    rmSync(repo, { recursive: true, force: true });
  }
}

test('a release whose installed-package check passes creates the next tag', async () => {
  await withRepo(async (repo) => {
    const result = await releaseRepo({
      repoRoot: repo,
      bumpType: 'patch',
      message: 'fix',
      checkInstalled: () => 0,
    });

    assert.deepEqual(result, { ok: true, tag: 'v1.0.1', tagMessage: 'v1.0.1: fix' });
    assert.deepEqual(tags(repo), ['v1.0.0', 'v1.0.1']);
  });
});

test('a failing installed-package check creates no tag, and the next run reuses the version', async () => {
  await withRepo(async (repo) => {
    const failed = await releaseRepo({
      repoRoot: repo,
      bumpType: 'patch',
      message: 'fix',
      checkInstalled: () => 1,
    });

    assert.equal(failed.ok, false);
    assert.match(failed.reason, /installed-package check failed/);
    assert.deepEqual(tags(repo), ['v1.0.0']);

    const retried = await releaseRepo({
      repoRoot: repo,
      bumpType: 'patch',
      message: 'fix',
      checkInstalled: () => 0,
    });
    assert.equal(retried.tag, 'v1.0.1');
  });
});

test('a release from another branch or a dirty tree refuses before running the check', async () => {
  await withRepo(async (repo) => {
    let checks = 0;
    const checkInstalled = () => {
      checks += 1;
      return 0;
    };
    const release = () =>
      releaseRepo({ repoRoot: repo, bumpType: 'patch', message: 'x', checkInstalled });

    writeFileSync(path.join(repo, 'README.md'), 'changed\n');
    assert.match((await release()).reason, /dirty working tree/);

    git(['checkout', '-q', '--', 'README.md'], repo);
    git(['checkout', '-q', '-b', 'feature'], repo);
    assert.match((await release()).reason, /branch "feature"/);

    assert.equal(checks, 0);
    assert.deepEqual(tags(repo), ['v1.0.0']);
  });
});
