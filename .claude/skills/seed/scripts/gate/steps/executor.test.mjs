/* eslint-disable */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { resolveGateCwd, makeExecuteStep, DEFAULT_STEP_TIMEOUT_MS } from './executor.mjs';

const PROJECT_ROOT = path.resolve(import.meta.dirname, '..', '..', '..');

function git(args, cwd) {
  return execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
}

// Without a matching gitignore entry, the cache file's own creation shows up as a new untracked
// path and invalidates the signature it just recorded -- failing every run after the first.
function makeRepo() {
  const repo = realpathSync.native(mkdtempSync(path.join(os.tmpdir(), 'quality-gate-cache-')));
  git(['init', '-b', 'main'], repo);
  git(['config', 'user.email', 'test@example.com'], repo);
  git(['config', 'user.name', 'Test'], repo);
  git(['config', 'commit.gpgsign', 'false'], repo);
  writeFileSync(path.join(repo, 'README.md'), 'hello\n');
  writeFileSync(path.join(repo, '.gitignore'), '/.seed/.local/gate-cache.json\n');
  git(['add', '-A'], repo);
  git(['commit', '-m', 'Initial'], repo);
  return repo;
}

function markerCommand(markerPath) {
  return `node -e "require('fs').appendFileSync(process.argv[1], 'x')" "${markerPath}"`;
}

// Fixture spawned by the orphan-reaping tests below: spawn()'s pid is assigned synchronously
// (the OS process-creation call already ran by the time spawn() returns), so the marker file
// lands well before the fixture's own process is old enough to hit the synthetic timeout, even
// though the grandchild's node runtime is still starting up. The grandchild inherits this
// process's own process group (no `detached`) so the POSIX branch's group kill can reach it.
const ORPHAN_FIXTURE = `
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
const child = spawn(process.execPath, ['-e', 'setInterval(() => {}, 1000)'], { stdio: 'ignore' });
writeFileSync(process.argv[2], String(child.pid));
setInterval(() => {}, 1000);
`;

// Matches install-dependencies.mjs's isProcessAlive: on win32, signalling a pid you lack rights
// to (rather than one that doesn't exist) surfaces as EPERM, not success, so EPERM still counts
// as alive.
function pidIsAlive(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return error.code === 'EPERM';
  }
}

async function waitUntil(predicate, { timeoutMs = 5000, intervalMs = 50 } = {}) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (predicate()) return true;
    await new Promise((resolve) => setTimeout(resolve, intervalMs));
  }
  return predicate();
}

test('resolveGateCwd anchors to CLAUDE_PROJECT_DIR when the hook env sets it', () => {
  assert.equal(resolveGateCwd({ CLAUDE_PROJECT_DIR: 'I:\\repo' }), 'I:\\repo');
});

test('resolveGateCwd falls back to process.cwd() for a manual, non-hook invocation', () => {
  assert.equal(resolveGateCwd({}), process.cwd());
});

test('resolveGateCwd picks the worktree the session runs in when CLAUDE_PROJECT_DIR names the main checkout', () => {
  const repo = makeRepo();
  try {
    git(['commit', '--allow-empty', '-m', 'init'], repo);
    const worktree = path.join(repo, '.claude', 'worktrees', 'wt');
    git(['worktree', 'add', '-b', 'wt', worktree], repo);
    const sessionCwd = path.join(worktree, '.claude');
    mkdirSync(sessionCwd, { recursive: true });

    const resolved = resolveGateCwd({ CLAUDE_PROJECT_DIR: repo }, sessionCwd);

    assert.equal(realpathSync.native(resolved), realpathSync.native(worktree));
  } finally {
    rmSync(repo, { recursive: true, force: true });
  }
});

test('resolveGateCwd keeps CLAUDE_PROJECT_DIR when the session cwd is outside any git checkout', () => {
  const outside = realpathSync.native(mkdtempSync(path.join(os.tmpdir(), 'gate-no-git-')));
  try {
    assert.equal(resolveGateCwd({ CLAUDE_PROJECT_DIR: 'I:\\repo' }, outside), 'I:\\repo');
  } finally {
    rmSync(outside, { recursive: true, force: true });
  }
});

test('makeExecuteStep pins the step to the given root even when the caller process cwd has drifted', () => {
  const repoRoot = process.cwd();
  const nestedDir = path.join(repoRoot, '.claude', 'skills');
  process.chdir(nestedDir);
  try {
    const executeStep = makeExecuteStep(repoRoot);
    const result = executeStep({
      name: 'probe',
      command: 'node -e "process.stdout.write(process.cwd()); process.exit(1)"',
    });
    assert.equal(result.ok, false);
    assert.equal(result.output.trim(), repoRoot);
    assert.equal(result.timedOut, undefined);
  } finally {
    process.chdir(repoRoot);
  }
});

test('makeExecuteStep reports ok on a passing command', () => {
  const executeStep = makeExecuteStep(process.cwd());
  const result = executeStep({ name: 'probe', command: 'node -e "process.exit(0)"' });
  assert.equal(result.ok, true);
});

test('makeExecuteStep reports ok when a command finishes within a custom timeout', () => {
  const executeStep = makeExecuteStep(process.cwd(), { timeoutMs: 5000 });
  const result = executeStep({ name: 'probe', command: 'node -e "process.exit(0)"' });
  assert.equal(result.ok, true);
});

test('makeExecuteStep reaps the grandchild a timed-out step leaves behind, not just the shell it spawned directly', async () => {
  const tmpDir = mkdtempSync(path.join(os.tmpdir(), 'quality-gate-orphan-'));
  const fixturePath = path.join(tmpDir, 'orphan-fixture.mjs');
  const markerPath = path.join(tmpDir, 'grandchild-pid.txt');
  writeFileSync(fixturePath, ORPHAN_FIXTURE);
  try {
    const executeStep = makeExecuteStep(tmpDir, { timeoutMs: 3000 });
    const result = executeStep({
      name: 'orphan-probe',
      command: `node "${fixturePath}" "${markerPath}"`,
    });
    assert.equal(result.ok, false);
    assert.equal(result.timedOut, true);
    assert.equal(result.timeoutMs, 3000);

    const markerWritten = await waitUntil(() => {
      try {
        readFileSync(markerPath, 'utf8');
        return true;
      } catch {
        return false;
      }
    });
    assert.ok(markerWritten, 'grandchild never wrote its pid marker before the synthetic timeout');
    const grandchildPid = Number(readFileSync(markerPath, 'utf8').trim());

    // Covers the WMI-based tree walk on win32 and `process.kill(-pid, 'SIGKILL')` on POSIX —
    // makeExecuteStep picks the branch via process.platform itself, so this test exercises
    // whichever branch the host OS is actually running.
    const grandchildGone = await waitUntil(() => !pidIsAlive(grandchildPid));
    assert.ok(
      grandchildGone,
      `grandchild pid ${grandchildPid} outlived the timed-out step on ${process.platform}`,
    );
  } finally {
    // A just-killed process's file handles (e.g. its loaded .mjs module) can outlive the process
    // itself becoming unqueryable by a few hundred ms on Windows, so a bare rmSync can hit EPERM
    // here even though pidIsAlive above already confirms the process is gone.
    rmSync(tmpDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  }
});

test('makeExecuteStep does not flag an ordinary non-zero exit as timedOut', () => {
  const executeStep = makeExecuteStep(process.cwd());
  const result = executeStep({ name: 'probe', command: 'node -e "process.exit(1)"' });
  assert.equal(result.ok, false);
  assert.equal(result.timedOut, undefined);
});

test('makeExecuteStep skips a skipIfUnchanged step once its tree signature has already passed', () => {
  const repo = makeRepo();
  try {
    const markerPath = path.join(repo, 'marker.txt');
    writeFileSync(markerPath, '');
    const step = {
      name: 'test:scripts',
      command: markerCommand(markerPath),
      skipIfUnchanged: true,
    };
    const executeStep = makeExecuteStep(repo);

    const first = executeStep(step);
    assert.equal(first.ok, true);
    assert.equal(first.skipped, undefined);
    assert.equal(readFileSync(markerPath, 'utf8'), 'x');

    const second = executeStep(step);
    assert.equal(second.ok, true);
    assert.equal(second.skipped, true);
    assert.equal(readFileSync(markerPath, 'utf8'), 'x');
  } finally {
    rmSync(repo, { recursive: true, force: true });
  }
});

test('makeExecuteStep re-runs a skipIfUnchanged step once the tree changes', () => {
  const repo = makeRepo();
  try {
    const markerPath = path.join(repo, 'marker.txt');
    writeFileSync(markerPath, '');
    const step = {
      name: 'test:scripts',
      command: markerCommand(markerPath),
      skipIfUnchanged: true,
    };
    const executeStep = makeExecuteStep(repo);

    executeStep(step);
    writeFileSync(path.join(repo, 'new.txt'), 'x\n');
    const result = executeStep(step);

    assert.equal(result.ok, true);
    assert.equal(result.skipped, undefined);
    assert.equal(readFileSync(markerPath, 'utf8'), 'xx');
  } finally {
    rmSync(repo, { recursive: true, force: true });
  }
});

test('makeExecuteStep still skips an unchanged step that also carries an on list', () => {
  const repo = makeRepo();
  try {
    const markerPath = path.join(repo, 'marker.txt');
    writeFileSync(markerPath, '');
    const step = {
      name: 'test:scripts',
      command: markerCommand(markerPath),
      skipIfUnchanged: true,
      on: ['close'],
    };
    const executeStep = makeExecuteStep(repo);

    executeStep(step);
    const result = executeStep(step);

    assert.equal(result.skipped, true);
    assert.equal(readFileSync(markerPath, 'utf8'), 'x');
  } finally {
    rmSync(repo, { recursive: true, force: true });
  }
});

test('makeExecuteStep never skips a step that did not opt into skipIfUnchanged', () => {
  const repo = makeRepo();
  try {
    const markerPath = path.join(repo, 'marker.txt');
    writeFileSync(markerPath, '');
    const step = { name: 'lint', command: markerCommand(markerPath) };
    const executeStep = makeExecuteStep(repo);

    executeStep(step);
    const result = executeStep(step);

    assert.equal(result.ok, true);
    assert.equal(result.skipped, undefined);
    assert.equal(readFileSync(markerPath, 'utf8'), 'xx');
  } finally {
    rmSync(repo, { recursive: true, force: true });
  }
});

test('makeExecuteStep never skips a skipIfUnchanged step outside a git worktree', () => {
  const notARepo = realpathSync.native(mkdtempSync(path.join(os.tmpdir(), 'quality-gate-nogit-')));
  try {
    const markerPath = path.join(notARepo, 'marker.txt');
    writeFileSync(markerPath, '');
    const step = {
      name: 'test:scripts',
      command: markerCommand(markerPath),
      skipIfUnchanged: true,
    };
    const executeStep = makeExecuteStep(notARepo);

    executeStep(step);
    const result = executeStep(step);

    assert.equal(result.ok, true);
    assert.equal(result.skipped, undefined);
    assert.equal(readFileSync(markerPath, 'utf8'), 'xx');
  } finally {
    rmSync(notARepo, { recursive: true, force: true });
  }
});

test('the Stop hook outer timeout in .claude/settings.json keeps real margin over DEFAULT_STEP_TIMEOUT_MS', (t) => {
  const settingsPath = path.join(PROJECT_ROOT, '.claude', 'settings.json');
  // This file ships with the Seed bundle, and also runs from the
  // settings.json-less sandbox consumer-test-suite.test.mjs builds to prove the suite needs no
  // .git -- skip there instead of asserting against a file that sandbox never included.
  if (!existsSync(settingsPath)) {
    t.skip('.claude/settings.json is not part of this checkout');
    return;
  }
  const settings = JSON.parse(readFileSync(settingsPath, 'utf8'));
  const gateHook = settings.hooks.Stop[0].hooks.find((hook) =>
    hook.command.includes('run-quality-gate.mjs'),
  );
  const outerTimeoutMs = gateHook.timeout * 1000;
  const margin = outerTimeoutMs - DEFAULT_STEP_TIMEOUT_MS;

  assert.ok(
    margin >= 20_000,
    `outer Stop hook timeout (${outerTimeoutMs}ms) leaves only ${margin}ms over ` +
      `DEFAULT_STEP_TIMEOUT_MS (${DEFAULT_STEP_TIMEOUT_MS}ms) -- too little room for lint and the ` +
      'other GATE_STEPS to run on top of a step that legitimately hits its own cap',
  );
});
