// The scratch-repository fixture shared by the ritual test files: a throwaway git repo with a
// `.seed/` tree, and the scripts run against it as child processes under one session id.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { ALLOW_MAIN_WORKTREE_ENV } from './seed-start.mjs';

export const scriptsDir = path.resolve(import.meta.dirname, '..');
export const SESSION = 'test-session-id';
export const TICKET = '.seed/issues/demo/issues/01-do-the-thing.md';

export function git(args, cwd) {
  return execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
}

const BUILT_SECTION = '\n## Built\n\n- `src.mjs` — follows the flat scripts layout\n';

export function ticketFile({
  status = 'ready-for-agent',
  checked = true,
  built = true,
  title = 'Do the thing',
} = {}) {
  const box = checked ? '- [x]' : '- [ ]';
  return (
    `---\nTitle: ${title}\nStatus: ${status}\nBlocked by: none\n---\n\n` +
    `## What to build\n\nA thing.\n\n## Acceptance criteria\n\n${box} the thing is done\n` +
    (built ? BUILT_SECTION : '')
  );
}

// `gitignoreStore: true` mirrors a real seedling checkout, where `.gitignore` covers the session
// store and INDEX.md. That is not incidental: `git add`'s exclude pathspec behaves differently for
// a path the repo ignores, so a fixture without the ignore rule silently skips the case every real
// close hits — including INDEX.md never showing up as dirty for seed-close to stage.
export function makeRepo(ticketContent = ticketFile(), { gitignoreStore = true } = {}) {
  const repo = realpathSync.native(mkdtempSync(path.join(tmpdir(), 'seed-ritual-')));
  git(['init', '-b', 'main'], repo);
  git(['config', 'user.email', 'test@example.com'], repo);
  git(['config', 'user.name', 'Test'], repo);
  git(['config', 'commit.gpgsign', 'false'], repo);

  mkdirSync(path.join(repo, '.seed', 'issues', 'demo', 'issues'), { recursive: true });
  writeFileSync(path.join(repo, TICKET), ticketContent);
  writeFileSync(path.join(repo, 'README.md'), 'seed\n');
  if (gitignoreStore) {
    writeFileSync(path.join(repo, '.gitignore'), '/.seed/.sessions.json\n/.seed/issues/INDEX.md\n');
  }
  git(['add', '-A'], repo);
  git(['commit', '-m', 'Initial'], repo);
  return repo;
}

// `allowMainWorktree` defaults on: these fixtures are flat repos with no worktree separation of
// their own, which is exactly the situation SEED_ALLOW_MAIN_WORKTREE=1 exists for (ticket-closure/
// 05) — every test *not* specifically about that refusal opts out of it so it can test what it
// actually means to test. The handful of tests that are about it pass `allowMainWorktree: false`.
export function run(
  script,
  args,
  repo,
  { session = SESSION, allowMainWorktree = true, env = {} } = {},
) {
  const fullEnv = { ...process.env, CLAUDE_CODE_SESSION_ID: session };
  if (allowMainWorktree) fullEnv[ALLOW_MAIN_WORKTREE_ENV] = '1';
  else delete fullEnv[ALLOW_MAIN_WORKTREE_ENV];
  Object.assign(fullEnv, env); // an explicit env entry always wins over the default above
  return execFileSync('node', [path.join(scriptsDir, script), ...args], {
    cwd: repo,
    encoding: 'utf8',
    env: fullEnv,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
}

export function runExpectingFailure(script, args, repo, options) {
  try {
    run(script, args, repo, options);
    assert.fail(`expected ${script} to exit non-zero`);
  } catch (error) {
    return `${error.stdout ?? ''}${error.stderr ?? ''}`;
  }
}

export function read(repo, relative) {
  return readFileSync(path.join(repo, relative), 'utf8');
}

export function subjects(repo) {
  return git(['log', '--format=%s'], repo).trim().split('\n');
}

export function cleanup(repo) {
  rmSync(repo, { recursive: true, force: true });
}
