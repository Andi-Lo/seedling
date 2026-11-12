import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { copyTree } from './dist-build.mjs';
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
  writeFileSync(
    path.join(repo, 'package.json'),
    JSON.stringify({ name: 'fixture', version: '1.0.0' }, null, 2) + '\n',
  );
  writeFileSync(
    path.join(repo, 'package-lock.json'),
    JSON.stringify(
      {
        name: 'fixture',
        version: '1.0.0',
        lockfileVersion: 3,
        packages: { '': { name: 'fixture', version: '1.0.0' } },
      },
      null,
      2,
    ) + '\n',
  );
  mkdirSync(path.join(repo, '.claude/skills/seed'), { recursive: true });
  writeFileSync(path.join(repo, '.claude/skills/seed/VERSION'), 'v1.0.0\n');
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

    assert.deepEqual(result, {
      ok: true,
      previousTag: 'v1.0.0',
      tag: 'v1.0.1',
      tagMessage: 'v1.0.1: fix',
    });
    assert.deepEqual(tags(repo), ['v1.0.0', 'v1.0.1']);
    assert.equal(JSON.parse(git(['show', 'v1.0.1:package.json'], repo)).version, '1.0.1');
    const lock = JSON.parse(git(['show', 'v1.0.1:package-lock.json'], repo));
    assert.equal(lock.version, '1.0.1');
    assert.equal(lock.packages[''].version, '1.0.1');
    assert.equal(git(['show', 'v1.0.1:.claude/skills/seed/VERSION'], repo), 'v1.0.1\n');
    assert.equal(git(['status', '--porcelain'], repo), '');
  });
});

test('validation sees the prepared version and a thrown check restores the repository', async () => {
  await withRepo(async (repo) => {
    const head = git(['rev-parse', 'HEAD'], repo);
    await assert.rejects(
      releaseRepo({
        repoRoot: repo,
        bumpType: 'patch',
        message: 'fix',
        checkInstalled: () => {
          assert.equal(
            JSON.parse(readFileSync(path.join(repo, 'package.json'), 'utf8')).version,
            '1.0.1',
          );
          assert.equal(
            readFileSync(path.join(repo, '.claude/skills/seed/VERSION'), 'utf8'),
            'v1.0.1\n',
          );
          throw new Error('check crashed');
        },
      }),
      /check crashed/,
    );
    assert.equal(git(['rev-parse', 'HEAD'], repo), head);
    assert.equal(git(['status', '--porcelain'], repo), '');
    assert.deepEqual(tags(repo), ['v1.0.0']);
  });
});

test('a failing installed-package check creates no tag, and the next run reuses the version', async () => {
  await withRepo(async (repo) => {
    const head = git(['rev-parse', 'HEAD'], repo);
    const failed = await releaseRepo({
      repoRoot: repo,
      bumpType: 'patch',
      message: 'fix',
      checkInstalled: () => 1,
    });

    assert.equal(failed.ok, false);
    assert.match(failed.reason, /installed-package check failed/);
    assert.equal(git(['rev-parse', 'HEAD'], repo), head);
    assert.equal(git(['status', '--porcelain'], repo), '');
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

const seedlingRoot = path.resolve(import.meta.dirname, '..', '..');

// Runs `release.mjs` from a copy of seedling's scripts committed to a scratch repository, with a
// stub consumer-suite runner whose exit status stands in for the installed-package check.
function runReleaseCli(runnerStatus) {
  return withRepo((repo) => {
    copyTree(path.join(seedlingRoot, 'scripts'), path.join(repo, 'scripts'));
    writeFileSync(
      path.join(repo, 'scripts', 'run-consumer-tests.mjs'),
      `process.exit(${runnerStatus});\n`,
    );
    mkdirSync(path.join(repo, '.claude', 'skills', 'seed'), { recursive: true });
    writeFileSync(path.join(repo, '.claude', 'skills', 'seed', 'x.txt'), 'x');
    git(['add', '-A'], repo);
    git(['commit', '-q', '-m', 'scripts'], repo);

    const result = spawnSync(
      process.execPath,
      [path.join(repo, 'scripts', 'release.mjs'), 'patch', 'fix'],
      { cwd: repo, encoding: 'utf8' },
    );
    return {
      status: result.status,
      stderr: result.stderr,
      stdout: result.stdout,
      tags: tags(repo),
      taggedPackage:
        result.status === 0 ? JSON.parse(git(['show', 'v1.0.1:package.json'], repo)) : null,
    };
  });
}

test('the release command refuses and tags nothing when the installed-package check fails', async () => {
  const result = await runReleaseCli(1);

  assert.equal(result.status, 1);
  assert.match(result.stderr, /installed-package check failed/);
  assert.deepEqual(result.tags, ['v1.0.0']);
});

test('the release command tags once the installed-package check passes', async () => {
  const result = await runReleaseCli(0);

  assert.equal(result.status, 0);
  assert.deepEqual(result.tags, ['v1.0.0', 'v1.0.1']);
  assert.equal(result.taggedPackage.version, '1.0.1');
  assert.match(result.stdout, /^Released v1\.0\.0 -> v1\.0\.1$/m);
  assert.match(result.stdout, /git push origin master v1\.0\.1\s+\/bump-consumers v1\.0\.1/);
});
