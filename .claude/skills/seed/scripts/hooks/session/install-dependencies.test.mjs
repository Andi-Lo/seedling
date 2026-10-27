/* eslint-disable */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { installDependencies } from './install-dependencies.mjs';

function withTempWorktree(fn) {
  const dir = mkdtempSync(path.join(tmpdir(), 'seed-install-'));
  try {
    return fn(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

const lockPathIn = (dir) => path.join(dir, 'node_modules', '.seed-install.lock');

test('runs the installer under a lock and releases it afterwards', () => {
  withTempWorktree((dir) => {
    let sawLock = false;
    const result = installDependencies({
      cwd: dir,
      run: () => {
        sawLock = existsSync(lockPathIn(dir));
      },
    });
    assert.deepEqual(result, { ok: true });
    assert.equal(sawLock, true);
    assert.equal(existsSync(lockPathIn(dir)), false);
  });
});

test('returns lock-held without running when a live process holds the lock', () => {
  withTempWorktree((dir) => {
    mkdirSync(path.dirname(lockPathIn(dir)), { recursive: true });
    writeFileSync(lockPathIn(dir), String(process.pid));
    const result = installDependencies({
      cwd: dir,
      run: () => assert.fail('must not run'),
    });
    assert.deepEqual(result, { ok: false, reason: 'lock-held' });
    assert.equal(existsSync(lockPathIn(dir)), true);
  });
});

test('reclaims a lock left behind by a process that no longer exists', () => {
  withTempWorktree((dir) => {
    mkdirSync(path.dirname(lockPathIn(dir)), { recursive: true });
    writeFileSync(lockPathIn(dir), '2147483647');
    let ran = false;
    const result = installDependencies({
      cwd: dir,
      run: () => {
        ran = true;
      },
    });
    assert.deepEqual(result, { ok: true });
    assert.equal(ran, true);
    assert.equal(existsSync(lockPathIn(dir)), false);
  });
});

test('reports a failed installer with its first npm error line', () => {
  withTempWorktree((dir) => {
    const result = installDependencies({
      cwd: dir,
      run: () => {
        const error = new Error('Command failed: npm install');
        error.stderr =
          'npm warn config something\nnpm error code ERESOLVE\nnpm error A complete log of this run can be found in: x\n';
        throw error;
      },
    });
    assert.deepEqual(result, { ok: false, reason: 'failed', detail: 'npm error code ERESOLVE' });
    assert.equal(existsSync(lockPathIn(dir)), false);
  });
});

test('falls back to the error message when the installer fails without npm output', () => {
  withTempWorktree((dir) => {
    const result = installDependencies({
      cwd: dir,
      run: () => {
        throw new Error('spawn npm ENOENT');
      },
    });
    assert.deepEqual(result, { ok: false, reason: 'failed', detail: 'spawn npm ENOENT' });
  });
});
