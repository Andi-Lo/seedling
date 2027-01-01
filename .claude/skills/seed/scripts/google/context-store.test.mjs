/* eslint-disable */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { popContext, stashContext } from './context-store.mjs';

function withTempDir(run) {
  const dir = mkdtempSync(path.join(tmpdir(), 'seed-google-stash-'));
  try {
    return run(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test('stashContext prefers artifactDirectoryPath/scratch over the repo local state directory', () =>
  withTempDir((dir) => {
    const art = path.join(dir, 'art');
    const root = path.join(dir, 'repo');
    stashContext({ artifactDirectoryPath: art, root }, 'c1', 'in scratch', 1000);
    assert.equal(existsSync(path.join(art, 'scratch', 'seed-hook-context')), true);
    assert.equal(existsSync(path.join(root, '.seed')), false);
    assert.equal(popContext({ artifactDirectoryPath: art, root }, 'c1', 1005), 'in scratch');

    stashContext({ root }, 'c2', 'in local', 1000);
    assert.equal(existsSync(path.join(root, '.seed', '.local', '.gitignore')), true);
    assert.equal(popContext({ root }, 'c2', 1005), 'in local');
  }));

test('stashContext and popContext round-trip by toolCallId and consume each entry once', () =>
  withTempDir((dir) => {
    const loc = { artifactDirectoryPath: dir };
    stashContext(loc, 'call-a', 'lesson A', 1000);
    stashContext(loc, 'call-b', 'lesson B', 1000);
    assert.equal(popContext(loc, 'call-b', 1005), 'lesson B');
    assert.equal(popContext(loc, 'call-b', 1006), undefined);
    assert.equal(popContext(loc, 'call-a', 1007), 'lesson A');
  }));

test('stale entries older than the TTL are pruned on subsequent writes', () =>
  withTempDir((dir) => {
    const loc = { artifactDirectoryPath: dir };
    const later = 1000 + 11 * 60 * 1000;
    stashContext(loc, 'old', 'stale text', 1000);
    stashContext(loc, 'fresh', 'new text', later);
    assert.equal(popContext(loc, 'old', later), undefined);
    assert.equal(popContext(loc, 'fresh', later), 'new text');
  }));

test('popContext does not mutate disk and stashContext/popContext fail open on an unwritable root', () =>
  withTempDir((dir) => {
    const phantom = path.join(dir, 'not-created');
    assert.equal(popContext({ root: phantom }, 'c1'), undefined);
    assert.equal(existsSync(phantom), false);

    const blocked = path.join(dir, 'blocked');
    mkdirSync(blocked);
    writeFileSync(path.join(blocked, '.seed'), 'file');
    assert.doesNotThrow(() => stashContext({ root: blocked }, 'c1', 'lesson'));
    assert.equal(popContext({ root: blocked }, 'c1'), undefined);
  }));

test('concurrent stashContext processes do not clobber each other', async () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'seed-google-stash-'));
  try {
    const modUrl = pathToFileURL(path.join(import.meta.dirname, 'context-store.mjs')).href;
    const child = `import { stashContext } from ${JSON.stringify(modUrl)}; stashContext({ artifactDirectoryPath: process.argv[1] }, process.argv[2], process.argv[3]);`;
    const count = 12;
    await Promise.all(
      Array.from(
        { length: count },
        (_, i) =>
          new Promise((resolve, reject) => {
            const proc = spawn(process.execPath, [
              '--input-type=module',
              '-e',
              child,
              dir,
              `call-${i}`,
              `lesson-${i}`,
            ]);
            proc.on('error', reject);
            proc.on('close', (code) =>
              code === 0 ? resolve() : reject(new Error(`exit ${code}`)),
            );
          }),
      ),
    );
    const recovered = Array.from({ length: count }, (_, i) =>
      popContext({ artifactDirectoryPath: dir }, `call-${i}`),
    );
    assert.deepEqual(
      recovered,
      Array.from({ length: count }, (_, i) => `lesson-${i}`),
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
