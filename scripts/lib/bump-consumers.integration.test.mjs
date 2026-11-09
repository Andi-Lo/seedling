import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { bumpAll, bumpConsumer, planAll, readConsumerList, resolveTag } from './bump-consumers.mjs';

function git(args, cwd) {
  return execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
}

// Stands in for `npx github:Andi-Lo/seedling#<tag> sync`: writes each flagged Host's VERSION
// file, a seed.mjs whose `validate` fails when FAKE_VALIDATE_FAILS is set, and commits to the
// consumer's default branch when FAKE_MOVE_BASE names its main checkout.
const FAKE_SYNC = `import { mkdirSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
const args = process.argv.slice(2);
const tag = args.find((arg) => arg.includes('#')).split('#')[1];
const bundles = { '--claude': '.claude/skills/seed', '--pi': '.pi/skills/seed' };
for (const [flag, dir] of Object.entries(bundles)) {
  if (!args.includes(flag)) continue;
  mkdirSync(dir + '/scripts', { recursive: true });
  writeFileSync(dir + '/VERSION', tag + '\\n');
  writeFileSync(dir + '/scripts/seed.mjs', process.env.FAKE_VALIDATE_FAILS ? 'process.exit(1);\\n' : '');
  console.log('wrote   ' + dir + '/VERSION');
}
if (process.env.FAKE_MOVE_BASE) {
  execFileSync('git', ['commit', '--allow-empty', '-m', 'moved'], { cwd: process.env.FAKE_MOVE_BASE });
}
`;

function scratch(prefix) {
  return realpathSync.native(mkdtempSync(path.join(tmpdir(), prefix)));
}

function commitAll(repo, message) {
  git(['add', '-A'], repo);
  git(['commit', '-m', message], repo);
}

function initRepo(repo) {
  git(['init', '-b', 'main'], repo);
  git(['config', 'user.email', 'test@example.com'], repo);
  git(['config', 'user.name', 'Test'], repo);
  git(['config', 'commit.gpgsign', 'false'], repo);
}

function writeFile(repo, file, content) {
  mkdirSync(path.dirname(path.join(repo, file)), { recursive: true });
  writeFileSync(path.join(repo, file), content);
}

// A v5 consumer on `installed` with the given Hosts and `seed:sync` flags; seedSync false
// leaves the script out of package.json.
function makeConsumer({ installed = 'v5.1.2', hosts = ['claude'], seedSync = '--claude' } = {}) {
  const repo = scratch('bump-consumer-');
  initRepo(repo);
  writeFile(repo, 'fake-sync.mjs', FAKE_SYNC);
  const scripts = { test: 'node --test' };
  if (seedSync !== false) {
    scripts['seed:sync'] = `node fake-sync.mjs github:Andi-Lo/seedling#${installed} ${seedSync}`;
  }
  writeFile(repo, 'package.json', `${JSON.stringify({ name: 'consumer', scripts }, null, 2)}\n`);
  for (const host of hosts) writeFile(repo, `.${host}/skills/seed/VERSION`, `${installed}\n`);
  commitAll(repo, 'Initial');
  return repo;
}

function head(repo, ref = 'main') {
  return git(['rev-parse', ref], repo).trim();
}

function worktreeCount(repo) {
  return git(['worktree', 'list', '--porcelain'], repo)
    .split('\n')
    .filter((line) => line.startsWith('worktree ')).length;
}

test('a clean consumer is bumped, committed and fast-forwarded', () => {
  const repo = makeConsumer();
  const before = readFileSync(path.join(repo, 'package.json'), 'utf8');

  const outcome = bumpConsumer({ checkout: repo, tag: 'v5.2.0' });

  assert.equal(outcome.status, 'merged');
  assert.deepEqual(outcome.counts, { wrote: 1, created: 0, removed: 0 });
  assert.equal(head(repo), head(repo, 'seedling/v5.2.0'));
  assert.equal(git(['log', '-1', '--format=%s'], repo).trim(), 'Bump seedling to v5.2.0');
  assert.equal(
    readFileSync(path.join(repo, 'package.json'), 'utf8'),
    before.replace('#v5.1.2', '#v5.2.0'),
  );
  assert.equal(readFileSync(path.join(repo, '.claude/skills/seed/VERSION'), 'utf8'), 'v5.2.0\n');
  assert.equal(worktreeCount(repo), 1);
  assert.equal(git(['status', '--porcelain'], repo), '');
});

test('a consumer already on the tag is left without a branch', () => {
  const repo = makeConsumer({ installed: 'v5.2.0' });
  const outcome = bumpConsumer({ checkout: repo, tag: 'v5.2.0' });
  assert.equal(outcome.status, 'already-current');
  assert.equal(git(['branch', '--list', 'seedling/*'], repo), '');
});

test('uncommitted changes leave the bump on its branch', () => {
  const repo = makeConsumer();
  const base = head(repo);
  writeFile(repo, 'notes.txt', 'work in progress\n');

  const outcome = bumpConsumer({ checkout: repo, tag: 'v5.2.0' });

  assert.equal(outcome.status, 'branch-left');
  assert.match(outcome.reason, /uncommitted changes/);
  assert.equal(head(repo), base);
  assert.notEqual(head(repo, 'seedling/v5.2.0'), base);
});

test('a default branch that moved during the bump leaves the bump on its branch', (t) => {
  const repo = makeConsumer();
  process.env.FAKE_MOVE_BASE = repo;
  t.after(() => delete process.env.FAKE_MOVE_BASE);

  const outcome = bumpConsumer({ checkout: repo, tag: 'v5.2.0' });

  assert.equal(outcome.status, 'branch-left');
  assert.match(outcome.reason, /moved/);
  assert.equal(git(['log', '-1', '--format=%s'], repo).trim(), 'moved');
});

test('a major release is left on its branch', () => {
  const repo = makeConsumer();
  const base = head(repo);
  const outcome = bumpConsumer({ checkout: repo, tag: 'v6.0.0' });
  assert.equal(outcome.status, 'branch-left');
  assert.match(outcome.reason, /major release over v5\.1\.2/);
  assert.equal(head(repo), base);
});

test('a seed:sync flag for a Host with no installed bundle is pin-drift', () => {
  const repo = makeConsumer({ seedSync: '--claude --pi' });
  const base = head(repo);
  const outcome = bumpConsumer({ checkout: repo, tag: 'v5.2.0' });
  assert.equal(outcome.status, 'pin-drift');
  assert.match(outcome.reason, /--pi/);
  assert.equal(head(repo), base);
  assert.equal(outcome.branch, 'seedling/v5.2.0');
});

test('a v4 consumer needs migrate and gets no branch', () => {
  const repo = scratch('bump-v4-');
  initRepo(repo);
  writeFile(
    repo,
    'package.json',
    `${JSON.stringify({ devDependencies: { seedling: 'github:Andi-Lo/seedling#v4.1.0' } })}\n`,
  );
  commitAll(repo, 'Initial');

  const outcome = bumpConsumer({ checkout: repo, tag: 'v5.2.0' });

  assert.equal(outcome.status, 'needs-migrate');
  assert.equal(git(['branch', '--list', 'seedling/*'], repo), '');
});

test('a consumer without seed:sync is synced with the Hosts its bundles name', () => {
  const repo = makeConsumer({ hosts: ['claude', 'pi'], seedSync: false });
  const calls = [];
  const fallbackSync = (worktree, tag, hosts) => {
    calls.push({ tag, hosts });
    writeFile(worktree, '.claude/skills/seed/VERSION', `${tag}\n`);
    writeFile(worktree, '.pi/skills/seed/VERSION', `${tag}\n`);
    return 'wrote   .claude/skills/seed/VERSION\nwrote   .pi/skills/seed/VERSION\n';
  };

  const outcome = bumpConsumer({ checkout: repo, tag: 'v5.2.0', fallbackSync });

  assert.equal(outcome.status, 'merged');
  assert.deepEqual(calls, [{ tag: 'v5.2.0', hosts: ['claude', 'pi'] }]);
});

test('an older unmerged bump branch is reported and kept', () => {
  const repo = makeConsumer();
  git(['checkout', '-q', '-b', 'seedling/v5.1.9'], repo);
  git(['commit', '--allow-empty', '-m', 'held back'], repo);
  git(['checkout', '-q', 'main'], repo);

  const outcome = bumpConsumer({ checkout: repo, tag: 'v5.2.0' });

  assert.equal(outcome.status, 'merged');
  assert.deepEqual(outcome.warnings, ['unmerged seedling/v5.1.9 left alone']);
  assert.match(git(['branch', '--list', 'seedling/v5.1.9'], repo), /seedling\/v5\.1\.9/);
});

test('a validate failure with the new bundle is a warning, not a status', (t) => {
  const repo = makeConsumer();
  process.env.FAKE_VALIDATE_FAILS = '1';
  t.after(() => delete process.env.FAKE_VALIDATE_FAILS);

  const outcome = bumpConsumer({ checkout: repo, tag: 'v5.2.0' });

  assert.equal(outcome.status, 'merged');
  assert.equal(outcome.warnings.length, 1);
  assert.match(outcome.warnings[0], /validate fails/);
});

test('a failing consumer is reported and the run continues', () => {
  const missing = path.join(scratch('bump-missing-'), 'gone');
  const repo = makeConsumer();

  const outcomes = bumpAll({ checkouts: [missing, repo], tag: 'v5.2.0' });

  assert.equal(outcomes[0].status, 'failed');
  assert.equal(outcomes[1].status, 'merged');
});

test('a package.json with a byte-order mark is bumped like any other', () => {
  const repo = makeConsumer();
  const pkg = readFileSync(path.join(repo, 'package.json'), 'utf8');
  writeFile(repo, 'package.json', `﻿${pkg}`);
  commitAll(repo, 'BOM');

  assert.equal(bumpConsumer({ checkout: repo, tag: 'v5.2.0' }).status, 'merged');
});

test('a failed sync leaves no bump branch behind', () => {
  const repo = makeConsumer();
  writeFile(repo, 'fake-sync.mjs', 'process.exit(1);\n');
  commitAll(repo, 'Break sync');

  const [outcome] = bumpAll({ checkouts: [repo], tag: 'v5.2.0' });

  assert.equal(outcome.status, 'failed');
  assert.equal(git(['branch', '--list', 'seedling/*'], repo), '');
  assert.equal(worktreeCount(repo), 1);
});

test('a worktree reads the consumer list from the main checkout', () => {
  const seedling = scratch('bump-seedling-');
  initRepo(seedling);
  git(['commit', '--allow-empty', '-m', 'Initial'], seedling);
  const worktree = path.join(scratch('bump-wt-'), 'wt');
  git(['worktree', 'add', '-q', '-b', 'work', worktree], seedling);

  const empty = readConsumerList(worktree);
  assert.deepEqual(empty.paths, []);
  assert.match(empty.hint, /Copy consumers\.example\.json to consumers\.json in /);
  assert.ok(empty.hint.includes(seedling.replace(/\\/g, '/')) || empty.hint.includes(seedling));

  writeFileSync(path.join(seedling, 'consumers.json'), JSON.stringify(['/work/drafty']));
  assert.deepEqual(readConsumerList(worktree), { paths: ['/work/drafty'], hint: null });
  rmSync(worktree, { recursive: true, force: true });
});

test('a dry run names each plan and leaves the consumer as it was', () => {
  const clean = makeConsumer();
  const dirty = makeConsumer();
  writeFile(dirty, 'notes.txt', 'work in progress\n');
  const before = [clean, dirty].map((repo) => [head(repo), git(['branch', '--list'], repo)]);

  const lines = planAll({ checkouts: [clean, dirty], tag: 'v5.2.0' });

  assert.match(lines[0], /v5\.1\.2 -> v5\.2\.0 via npm run seed:sync, would fast-forward$/);
  assert.match(lines[1], /would stop at seedling\/v5\.2\.0: .* has uncommitted changes$/);
  const after = [clean, dirty].map((repo) => [head(repo), git(['branch', '--list'], repo)]);
  assert.deepEqual(after, before);
  assert.equal(worktreeCount(clean), 1);
  assert.equal(git(['status', '--porcelain'], dirty), '?? notes.txt\n');
});

test('the tag defaults to the newest release on origin and must exist there', () => {
  const origin = scratch('bump-origin-');
  initRepo(origin);
  git(['commit', '--allow-empty', '-m', 'Initial'], origin);
  for (const tag of ['v5.1.0', 'v5.10.0', 'v5.2.0', 'not-a-release']) git(['tag', tag], origin);
  const seedling = scratch('bump-clone-');
  git(['clone', '-q', origin, seedling], seedling);
  git(['tag', 'v9.0.0'], seedling);

  assert.deepEqual(resolveTag(seedling), { tag: 'v5.10.0' });
  assert.deepEqual(resolveTag(seedling, 'v5.2.0'), { tag: 'v5.2.0' });
  assert.match(resolveTag(seedling, 'v9.0.0').error, /v9\.0\.0 is not a tag on origin/);
});
