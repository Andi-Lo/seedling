/* eslint-disable */
// The scratch-repository fixture shared by the ritual test files: a throwaway git repo with a
// `.seed/` tree, and the scripts run against it as child processes under one session id.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { ALLOW_MAIN_WORKTREE_ENV } from './claim-refusals.mjs';

export const seedEntry = path.resolve(import.meta.dirname, '..', '..', 'seed.mjs');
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

// No .gitignore: the session store and INDEX.md stay out of git only because `.seed/.local/`
// ignores itself.
export function makeRepo(ticketContent = ticketFile()) {
  const repo = realpathSync.native(mkdtempSync(path.join(tmpdir(), 'seed-ritual-')));
  git(['init', '-b', 'main'], repo);
  git(['config', 'user.email', 'test@example.com'], repo);
  git(['config', 'user.name', 'Test'], repo);
  git(['config', 'commit.gpgsign', 'false'], repo);

  mkdirSync(path.join(repo, '.seed', 'issues', 'demo', 'issues'), { recursive: true });
  writeFileSync(path.join(repo, TICKET), ticketContent);
  writeFileSync(path.join(repo, 'README.md'), 'seed\n');
  git(['add', '-A'], repo);
  git(['commit', '-m', 'Initial'], repo);
  return repo;
}

// `allowMainWorktree` defaults on: these fixtures are flat repos with no worktree separation of
// their own, which is exactly the situation SEED_ALLOW_MAIN_WORKTREE=1 exists for (ticket-closure/
// 05) — every test *not* specifically about that refusal opts out of it so it can test what it
// actually means to test. The handful of tests that are about it pass `allowMainWorktree: false`.
export function run(
  command,
  args,
  repo,
  { session = SESSION, allowMainWorktree = true, env = {} } = {},
) {
  const fullEnv = { ...process.env, CLAUDE_CODE_SESSION_ID: session };
  delete fullEnv.SEED_SESSION_ID;
  if (allowMainWorktree) fullEnv[ALLOW_MAIN_WORKTREE_ENV] = '1';
  else delete fullEnv[ALLOW_MAIN_WORKTREE_ENV];
  Object.assign(fullEnv, env);
  return execFileSync('node', [seedEntry, command, ...args], {
    cwd: repo,
    encoding: 'utf8',
    env: fullEnv,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
}

export function runExpectingFailure(command, args, repo, options) {
  try {
    run(command, args, repo, options);
    assert.fail(`expected seed.mjs ${command} to exit non-zero`);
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
