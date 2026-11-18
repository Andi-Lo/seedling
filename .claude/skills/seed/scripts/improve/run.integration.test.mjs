/* eslint-disable */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import {
  existsSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { addWorktree, mainCheckout, removeWorktree, worktreePath } from './run.mjs';

const SEED = path.join(import.meta.dirname, '..', 'seed.mjs');

function git(args, cwd) {
  return execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
}

function withRepo(body) {
  const main = realpathSync.native(mkdtempSync(path.join(tmpdir(), 'improve-worktree-')));
  try {
    git(['init', '-b', 'main'], main);
    git(['config', 'user.email', 'test@example.com'], main);
    git(['config', 'user.name', 'Test'], main);
    git(['config', 'commit.gpgsign', 'false'], main);
    writeFileSync(path.join(main, 'README.md'), 'hello\n');
    git(['add', '-A'], main);
    git(['commit', '-m', 'Initial'], main);
    body(main);
  } finally {
    rmSync(main, { recursive: true, force: true });
  }
}

const exclude = (main) => readFileSync(path.join(main, '.git', 'info', 'exclude'), 'utf8');

test('the worktree sits under .claude/worktrees off the default branch, excluded once', () => {
  withRepo((main) => {
    const target = addWorktree(main, 'improve/lesson-abcd1234');
    assert.equal(target, path.join(main, '.claude', 'worktrees', 'improve-lesson-abcd1234'));
    assert.equal(git(['branch', '--show-current'], target).trim(), 'improve/lesson-abcd1234');
    assert.equal(mainCheckout(target), main);
    assert.equal(git(['status', '--porcelain'], main), '');
    addWorktree(main, 'improve/lesson-ffff0000');
    assert.equal(
      exclude(main)
        .split('\n')
        .filter((line) => line === '/.claude/worktrees/').length,
      1,
    );
  });
});

test('a checkout that already ignores the worktrees gets no exclude line', () => {
  withRepo((main) => {
    writeFileSync(path.join(main, '.gitignore'), '.claude/worktrees/\n');
    addWorktree(main, 'improve/lesson-abcd1234');
    assert.doesNotMatch(exclude(main), /\/\.claude\/worktrees\//);
  });
});

test('removal deletes the worktree with its uncommitted files and the branch', () => {
  withRepo((main) => {
    const target = addWorktree(main, 'improve/lesson-abcd1234');
    writeFileSync(path.join(target, 'scratch.txt'), 'x\n');
    assert.deepEqual(removeWorktree(main, 'improve/lesson-abcd1234', main), {
      removed: true,
      target,
    });
    assert.equal(existsSync(target), false);
    assert.equal(git(['branch', '--list', 'improve/*'], main), '');
  });
});

test('removal is refused from inside the worktree, and a non-cycle branch is refused outright', () => {
  withRepo((main) => {
    const target = addWorktree(main, 'improve/lesson-abcd1234');
    assert.equal(removeWorktree(main, 'improve/lesson-abcd1234', target).removed, false);
    assert.equal(existsSync(target), true);
    assert.throws(() => removeWorktree(main, 'main', main), /not a cycle branch/);
  });
});

test('seed.mjs improve takes and reports a held lock from a worktree', () => {
  withRepo((main) => {
    const target = addWorktree(main, 'improve/lesson-abcd1234');
    const run = (cwd) => {
      try {
        return {
          code: 0,
          out: execFileSync('node', [SEED, 'improve', 'lock'], {
            cwd,
            encoding: 'utf8',
            stdio: 'pipe',
          }),
        };
      } catch (error) {
        return { code: error.status, out: error.stderr };
      }
    };
    assert.equal(run(target).code, 0);
    assert.equal(existsSync(path.join(main, '.seed', '.local', 'improve.lock')), true);
    const held = run(main);
    assert.equal(held.code, 1);
    assert.match(held.out, /The improve lock is held since/);
    assert.equal(
      worktreePath(main, 'improve/x'),
      path.join(main, '.claude', 'worktrees', 'improve-x'),
    );
  });
});
