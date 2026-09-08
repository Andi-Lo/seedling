import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { resolveGateCwd, makeExecuteStep } from './quality-gate-executor.mjs';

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

test('makeExecuteStep pins the step to the given root even when the caller process cwd has drifted', () => {
  const repoRoot = process.cwd();
  const nestedDir = path.join(repoRoot, '.claude', 'hooks');
  process.chdir(nestedDir);
  try {
    const executeStep = makeExecuteStep(repoRoot);
    const result = executeStep({
      name: 'probe',
      command: 'node -e "process.stdout.write(process.cwd()); process.exit(1)"',
    });
    assert.equal(result.ok, false);
    assert.equal(result.output.trim(), repoRoot);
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
