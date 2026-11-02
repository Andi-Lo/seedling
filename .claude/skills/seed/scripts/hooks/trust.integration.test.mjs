/* eslint-disable */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { hookCheckout } from './trust.mjs';

const bundleScripts = path.resolve(import.meta.dirname, '..');

function git(args, cwd) {
  return execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
}

function scratch(prefix) {
  return realpathSync.native(mkdtempSync(path.join(tmpdir(), prefix)));
}

function makeProjectWithWorktree() {
  const project = scratch('seed-trust-');
  git(['init', '-q', '-b', 'main'], project);
  git(['config', 'user.email', 'test@example.com'], project);
  git(['config', 'user.name', 'Test'], project);
  git(['config', 'commit.gpgsign', 'false'], project);
  cpSync(bundleScripts, path.join(project, '.claude', 'skills', 'seed', 'scripts'), {
    recursive: true,
  });
  git(['add', '-A'], project);
  git(['commit', '-q', '-m', 'bundle'], project);
  const worktree = `${project}-worktree`;
  git(['worktree', 'add', '-q', '-b', 'feature', worktree], project);
  return { project, worktree: realpathSync.native(worktree) };
}

test("hookCheckout trusts a worktree of the loader's repository and nothing else", () => {
  const { project, worktree } = makeProjectWithWorktree();
  const foreign = scratch('seed-trust-foreign-');
  const loose = scratch('seed-trust-loose-');
  try {
    git(['init', '-q'], foreign);
    assert.equal(path.resolve(hookCheckout(path.join(worktree, '.claude'), project)), worktree);
    assert.equal(path.resolve(hookCheckout(project, project)), project);
    assert.equal(hookCheckout(foreign, project), project);
    assert.equal(hookCheckout(loose, project), project);
    assert.equal(hookCheckout(undefined, project), project);
  } finally {
    for (const dir of [worktree, project, foreign, loose])
      rmSync(dir, { recursive: true, force: true });
  }
});

test("the project's loader hands a worktree session to the worktree's own bundle", () => {
  const { project, worktree } = makeProjectWithWorktree();
  try {
    const marker = path.join(worktree, 'worktree-bundle-ran');
    writeFileSync(
      path.join(worktree, '.claude', 'skills', 'seed', 'scripts', 'seed.mjs'),
      `import { writeFileSync } from 'node:fs';\nwriteFileSync(${JSON.stringify(marker)}, '');\nprocess.stdout.write('{}');\n`,
    );
    const output = execFileSync(
      'node',
      [
        path.join(project, '.claude', 'skills', 'seed', 'scripts', 'seed.mjs'),
        'hook',
        'PreToolUse',
      ],
      {
        cwd: worktree,
        env: { ...process.env, CLAUDE_PROJECT_DIR: project, SEED_HOOK_HANDED_OFF: '' },
        input: JSON.stringify({ cwd: worktree, tool_name: 'Read', tool_input: {} }),
        encoding: 'utf8',
      },
    );
    assert.equal(output, '{}');
    assert.ok(existsSync(marker));
  } finally {
    rmSync(worktree, { recursive: true, force: true });
    rmSync(project, { recursive: true, force: true });
  }
});
