/* eslint-disable */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, rmSync, utimesSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { LOCK_NAME, STALE_LOCK_MS, releaseLock, takeLock } from './run.mjs';

function withCheckout(body) {
  const main = mkdtempSync(path.join(tmpdir(), 'improve-lock-'));
  try {
    body(main);
  } finally {
    rmSync(main, { recursive: true, force: true });
  }
}

const lockFile = (main) => path.join(main, '.seed', '.local', LOCK_NAME);

test('the lock is taken once, in a self-ignoring .seed/.local, and held against a second run', () => {
  withCheckout((main) => {
    const now = new Date('2026-11-18T10:00:00.000Z');
    assert.deepEqual(takeLock(main, now), { taken: true, file: lockFile(main), since: null });
    assert.equal(readFileSync(lockFile(main), 'utf8'), '2026-11-18T10:00:00.000Z\n');
    assert.equal(readFileSync(path.join(main, '.seed', '.local', '.gitignore'), 'utf8'), '*\n');
    utimesSync(lockFile(main), now, now);
    const later = new Date(now.getTime() + STALE_LOCK_MS);
    const second = takeLock(main, later);
    assert.equal(second.taken, false);
    assert.equal(second.since.getTime(), now.getTime());
  });
});

test('a lock older than a day is replaced', () => {
  withCheckout((main) => {
    const then = new Date('2026-11-16T10:00:00.000Z');
    takeLock(main, then);
    utimesSync(lockFile(main), then, then);
    const now = new Date(then.getTime() + STALE_LOCK_MS + 1000);
    const result = takeLock(main, now);
    assert.equal(result.taken, true);
    assert.equal(result.since.getTime(), then.getTime());
    assert.equal(readFileSync(lockFile(main), 'utf8'), `${now.toISOString()}\n`);
  });
});

test('releasing removes the lock, and releasing none is no error', () => {
  withCheckout((main) => {
    takeLock(main);
    releaseLock(main);
    assert.equal(existsSync(lockFile(main)), false);
    releaseLock(main);
    assert.equal(takeLock(main).taken, true);
  });
});
