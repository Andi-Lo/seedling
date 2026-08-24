import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { shouldRegenIndexAfterCommand } from './regen-index-after-merge.mjs';

test('matches git merge/pull/rebase as the immediate subcommand', () => {
  assert.equal(shouldRegenIndexAfterCommand('git merge feature/foo'), true);
  assert.equal(shouldRegenIndexAfterCommand('git pull'), true);
  assert.equal(shouldRegenIndexAfterCommand('git pull --rebase'), true);
  assert.equal(shouldRegenIndexAfterCommand('git rebase main'), true);
  assert.equal(shouldRegenIndexAfterCommand('git commit -m "merge conflicts fixed"'), false);
  assert.equal(shouldRegenIndexAfterCommand('git status'), false);
  assert.equal(shouldRegenIndexAfterCommand(''), false);
  assert.equal(shouldRegenIndexAfterCommand(undefined), false);
});

// Real git repo, real .gitattributes, real seed-index.mjs -- the acceptance criterion this
// guards ("no conflict markers on a fresh clone with no local git configuration") is only
// meaningful proven against actual git merge behaviour, not against a mock.
const realSeedScriptsDir = path.resolve(import.meta.dirname, '..', '..', '..', '.seed', 'scripts');
const hookPath = path.resolve(import.meta.dirname, '..', 'regen-index-after-merge.mjs');

function git(args, cwd) {
  return execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
}

function ticket(status) {
  return (
    `---\nTitle: Demo\nStatus: ${status}\nBlocked by: none\n---\n\n` +
    `## What to build\n\nx\n\n## Acceptance criteria\n\n- [x] done\n`
  );
}

function ticketPath(repo, name) {
  return path.join(repo, '.seed', 'issues', 'demo', 'issues', name);
}

function regenIndex(repo) {
  execFileSync('node', [path.join(realSeedScriptsDir, 'seed-index.mjs')], {
    cwd: repo,
    stdio: 'ignore',
  });
}

function indexContent(repo) {
  return readFileSync(path.join(repo, '.seed', 'issues', 'INDEX.md'), 'utf8');
}

function makeRepo() {
  const repo = realpathSync.native(mkdtempSync(path.join(tmpdir(), 'regen-index-')));
  git(['init', '-b', 'main'], repo);
  git(['config', 'user.email', 'test@example.com'], repo);
  git(['config', 'user.name', 'Test'], repo);
  git(['config', 'commit.gpgsign', 'false'], repo);

  mkdirSync(path.join(repo, '.seed', 'issues', 'demo', 'issues'), { recursive: true });
  cpSync(realSeedScriptsDir, path.join(repo, '.seed', 'scripts'), { recursive: true });
  writeFileSync(path.join(repo, '.gitattributes'), '.seed/issues/INDEX.md merge=union\n');
  writeFileSync(ticketPath(repo, '01-a.md'), ticket('ready-for-agent'));
  writeFileSync(ticketPath(repo, '02-b.md'), ticket('ready-for-agent'));
  regenIndex(repo);
  git(['add', '-A'], repo);
  git(['commit', '-m', 'Initial'], repo);
  return repo;
}

test('a union merge of two branches that each closed a different ticket leaves no conflict markers, and the hook restores a correct INDEX.md', () => {
  const repo = makeRepo();
  try {
    git(['checkout', '-b', 'close-01'], repo);
    writeFileSync(ticketPath(repo, '01-a.md'), ticket('done'));
    regenIndex(repo);
    git(['add', '-A'], repo);
    git(['commit', '-m', 'Close 01'], repo);

    git(['checkout', 'main'], repo);
    git(['checkout', '-b', 'close-02'], repo);
    writeFileSync(ticketPath(repo, '02-b.md'), ticket('done'));
    regenIndex(repo);
    git(['add', '-A'], repo);
    git(['commit', '-m', 'Close 02'], repo);

    git(['checkout', 'main'], repo);
    git(['merge', '--no-edit', 'close-01'], repo);

    // Both branches edited the same INDEX.md lines differently -- without `merge=union` this
    // second merge would leave conflict markers and a non-zero exit.
    assert.doesNotThrow(() => git(['merge', '--no-edit', 'close-02'], repo));
    assert.doesNotMatch(indexContent(repo), /<{7}|={7}|>{7}/);

    // The union merge's own output can still be wrong (e.g. duplicated lines from both sides) --
    // simulate the PostToolUse hook observing the merge command and fixing it up before it can
    // reach a commit.
    const result = JSON.parse(
      execFileSync('node', [hookPath], {
        cwd: repo,
        input: JSON.stringify({ tool_input: { command: 'git merge close-02' } }),
        encoding: 'utf8',
      }),
    );
    assert.deepEqual(result, {});

    const regenerated = indexContent(repo);
    regenIndex(repo);
    assert.equal(regenerated, indexContent(repo));
    assert.match(regenerated, /2\/2 done/);
  } finally {
    rmSync(repo, { recursive: true, force: true });
  }
});

test('the hook is a no-op for a command that is not a merge/pull/rebase', () => {
  const repo = makeRepo();
  try {
    const before = indexContent(repo);
    writeFileSync(ticketPath(repo, '01-a.md'), ticket('done'));

    const result = JSON.parse(
      execFileSync('node', [hookPath], {
        cwd: repo,
        input: JSON.stringify({ tool_input: { command: 'git status' } }),
        encoding: 'utf8',
      }),
    );
    assert.deepEqual(result, {});
    assert.equal(indexContent(repo), before);
  } finally {
    rmSync(repo, { recursive: true, force: true });
  }
});
