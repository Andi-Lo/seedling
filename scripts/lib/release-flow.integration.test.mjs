import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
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

function withRepo(run) {
  const repo = makeRepo();
  try {
    return run(repo);
  } finally {
    rmSync(repo, { recursive: true, force: true });
  }
}

test('a release commits the bumped versions and creates the next tag', () => {
  withRepo((repo) => {
    const result = releaseRepo({ repoRoot: repo, bumpType: 'patch', message: 'fix' });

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

test('a release from another branch or a dirty tree refuses and tags nothing', () => {
  withRepo((repo) => {
    const release = () => releaseRepo({ repoRoot: repo, bumpType: 'patch', message: 'x' });

    writeFileSync(path.join(repo, 'README.md'), 'changed\n');
    assert.match(release().reason, /dirty working tree/);

    git(['checkout', '-q', '--', 'README.md'], repo);
    git(['checkout', '-q', '-b', 'feature'], repo);
    assert.match(release().reason, /branch "feature"/);

    assert.deepEqual(tags(repo), ['v1.0.0']);
  });
});

const seedlingRoot = path.resolve(import.meta.dirname, '..', '..');

test('the release command tags the next version and names the push', () => {
  withRepo((repo) => {
    cpSync(path.join(seedlingRoot, 'scripts'), path.join(repo, 'scripts'), { recursive: true });
    git(['add', '-A'], repo);
    git(['commit', '-q', '-m', 'scripts'], repo);

    const result = spawnSync(
      process.execPath,
      [path.join(repo, 'scripts', 'release.mjs'), 'patch', 'fix'],
      { cwd: repo, encoding: 'utf8' },
    );

    assert.equal(result.status, 0, result.stderr);
    assert.deepEqual(tags(repo), ['v1.0.0', 'v1.0.1']);
    assert.equal(JSON.parse(git(['show', 'v1.0.1:package.json'], repo)).version, '1.0.1');
    assert.match(result.stdout, /^Released v1\.0\.0 -> v1\.0\.1$/m);
    assert.match(result.stdout, /git push origin master v1\.0\.1\s+\/bump-consumers v1\.0\.1/);
  });
});
