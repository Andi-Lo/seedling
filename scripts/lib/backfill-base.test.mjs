import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, readFileSync, existsSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { backfillBase, backfillFromSource } from './backfill-base.mjs';
import { applyFromSource, readBaseBlob, contentHash, VERSION_MARKER_FILE } from './dist-apply.mjs';

function makeRoot() {
  return mkdtempSync(path.join(os.tmpdir(), 'backfill-base-test-'));
}

function makeDistDir(root, files) {
  const distDir = path.join(root, 'dist');
  for (const [filePath, content] of Object.entries(files)) {
    const full = path.join(distDir, filePath);
    mkdirSync(path.dirname(full), { recursive: true });
    writeFileSync(full, content);
  }
  return distDir;
}

test('backfillBase records marker hash and base blob for a named path with no marker entry, target untouched', () => {
  const root = makeRoot();
  try {
    const distDir = makeDistDir(root, { 'a.txt': 'installed content\n' });
    const targetDir = path.join(root, 'target');
    mkdirSync(targetDir, { recursive: true });
    writeFileSync(path.join(targetDir, 'a.txt'), 'consumer content\n');

    const result = backfillBase({ distDir, targetDir, paths: ['a.txt'] });

    assert.deepEqual(result.recorded, ['a.txt']);
    assert.deepEqual(result.refused, []);
    assert.deepEqual(result.errors, []);

    // Target file itself is never touched.
    assert.equal(readFileSync(path.join(targetDir, 'a.txt'), 'utf8'), 'consumer content\n');

    const marker = JSON.parse(readFileSync(path.join(targetDir, VERSION_MARKER_FILE), 'utf8'));
    const hash = contentHash(Buffer.from('installed content\n'));
    assert.equal(marker.files['a.txt'], hash);
    assert.deepEqual(readBaseBlob(targetDir, hash), Buffer.from('installed content\n'));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('backfillBase writes the missing base blob for a marker entry with no blob on disk, leaving the entry as it was', () => {
  const root = makeRoot();
  try {
    const distDir = makeDistDir(root, { 'a.txt': 'installed content\n' });
    const targetDir = path.join(root, 'target');
    mkdirSync(targetDir, { recursive: true });
    writeFileSync(path.join(targetDir, 'a.txt'), 'consumer content\n');

    const hash = contentHash(Buffer.from('installed content\n'));
    const markerPath = path.join(targetDir, VERSION_MARKER_FILE);
    mkdirSync(path.dirname(markerPath), { recursive: true });
    writeFileSync(
      markerPath,
      JSON.stringify({ ref: 'v1.0.0', appliedAt: null, files: { 'a.txt': hash } }, null, 2) + '\n',
    );
    // The memory-marker-only state: hash recorded, no blob under .seedling/base.
    assert.equal(readBaseBlob(targetDir, hash), null);

    const result = backfillBase({ distDir, targetDir, paths: ['a.txt'] });

    assert.deepEqual(result.recorded, ['a.txt']);
    const marker = JSON.parse(readFileSync(path.join(targetDir, VERSION_MARKER_FILE), 'utf8'));
    assert.equal(marker.files['a.txt'], hash);
    assert.deepEqual(readBaseBlob(targetDir, hash), Buffer.from('installed content\n'));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('backfillBase --matching records every marker-less path whose target content equals installed content, refusing the rest', () => {
  const root = makeRoot();
  try {
    const distDir = makeDistDir(root, {
      'same.txt': 'shared content\n',
      'different.txt': 'installed content\n',
    });
    const targetDir = path.join(root, 'target');
    mkdirSync(targetDir, { recursive: true });
    writeFileSync(path.join(targetDir, 'same.txt'), 'shared content\n');
    writeFileSync(path.join(targetDir, 'different.txt'), 'consumer content\n');

    const result = backfillBase({ distDir, targetDir, matching: true });

    assert.deepEqual(result.recorded, ['same.txt']);
    assert.deepEqual(result.refused, ['different.txt']);
    assert.deepEqual(result.errors, []);

    const marker = JSON.parse(readFileSync(path.join(targetDir, VERSION_MARKER_FILE), 'utf8'));
    assert.ok(marker.files['same.txt']);
    assert.equal(marker.files['different.txt'], undefined);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('backfillBase records a named path whose content differs from installed content, refused under --matching alone', () => {
  const root = makeRoot();
  try {
    const distDir = makeDistDir(root, { 'different.txt': 'installed content\n' });
    const targetDir = path.join(root, 'target');
    mkdirSync(targetDir, { recursive: true });
    writeFileSync(path.join(targetDir, 'different.txt'), 'consumer content\n');

    const matchingOnly = backfillBase({ distDir, targetDir, matching: true });
    assert.deepEqual(matchingOnly.recorded, []);
    assert.deepEqual(matchingOnly.refused, ['different.txt']);

    const named = backfillBase({ distDir, targetDir, paths: ['different.txt'] });
    assert.deepEqual(named.recorded, ['different.txt']);
    assert.deepEqual(named.refused, []);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('backfillBase reports a one-line error and records nothing for a path seedling does not ship', () => {
  const root = makeRoot();
  try {
    const distDir = makeDistDir(root, { 'a.txt': 'installed content\n' });
    const targetDir = path.join(root, 'target');
    mkdirSync(targetDir, { recursive: true });
    writeFileSync(path.join(targetDir, 'unshipped.txt'), 'consumer content\n');

    const result = backfillBase({ distDir, targetDir, paths: ['unshipped.txt'] });

    assert.deepEqual(result.recorded, []);
    assert.deepEqual(result.errors, [
      { path: 'unshipped.txt', message: 'seedling does not ship unshipped.txt' },
    ]);
    assert.equal(existsSync(path.join(targetDir, VERSION_MARKER_FILE)), false);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('backfillBase reports a one-line error and records nothing for a shipped path absent from the target', () => {
  const root = makeRoot();
  try {
    const distDir = makeDistDir(root, { 'a.txt': 'installed content\n' });
    const targetDir = path.join(root, 'target');
    mkdirSync(targetDir, { recursive: true });

    const result = backfillBase({ distDir, targetDir, paths: ['a.txt'] });

    assert.deepEqual(result.recorded, []);
    assert.deepEqual(result.errors, [{ path: 'a.txt', message: 'a.txt is not in your tree' }]);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('backfillBase is idempotent — running twice reports nothing to do the second time and changes no file', () => {
  const root = makeRoot();
  try {
    const distDir = makeDistDir(root, { 'a.txt': 'installed content\n', 'same.txt': 'x\n' });
    const targetDir = path.join(root, 'target');
    mkdirSync(targetDir, { recursive: true });
    writeFileSync(path.join(targetDir, 'a.txt'), 'consumer content\n');
    writeFileSync(path.join(targetDir, 'same.txt'), 'x\n');

    backfillBase({ distDir, targetDir, paths: ['a.txt'], matching: true });
    const markerAfterFirst = readFileSync(path.join(targetDir, VERSION_MARKER_FILE), 'utf8');

    const second = backfillBase({ distDir, targetDir, paths: ['a.txt'], matching: true });

    assert.deepEqual(second.recorded, []);
    assert.deepEqual(second.refused, []);
    assert.deepEqual(second.errors, []);
    assert.equal(readFileSync(path.join(targetDir, VERSION_MARKER_FILE), 'utf8'), markerAfterFirst);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('backfillFromSource builds dist from packageRoot at invocation time, with no pre-built dist required', () => {
  const root = makeRoot();
  try {
    const packageRoot = path.join(root, 'package');
    const targetDir = path.join(root, 'target');
    mkdirSync(packageRoot, { recursive: true });
    mkdirSync(targetDir, { recursive: true });
    writeFileSync(path.join(packageRoot, 'CLAUDE.md'), 'tooling doc\n');
    writeFileSync(path.join(packageRoot, 'package.json'), JSON.stringify({}));
    writeFileSync(path.join(targetDir, 'CLAUDE.md'), 'tooling doc\n');

    const manifest = { copy: ['CLAUDE.md'], stub: {}, merge: 'package.json', mergeKeys: [] };

    const result = backfillFromSource({ packageRoot, targetDir, matching: true, manifest });

    assert.deepEqual(result.recorded, ['CLAUDE.md']);
    assert.equal(existsSync(path.join(packageRoot, 'dist')), false);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

// End-to-end: a legacy target predating the base store has this file present with no
// marker entry at all. Before backfill, the next apply's edit-with-no-base path reports
// `conflict` (see dist-apply.mjs's classify()). After backfill, the same apply — shipping a
// change on different lines from the consumer's own edit — merges cleanly instead.
test('backfill-base unsticks a marker-less legacy file: conflict before, merged after (real MANIFEST)', () => {
  const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
  const root = mkdtempSync(path.join(os.tmpdir(), 'backfill-base-e2e-test-'));
  const targetDir = path.join(root, 'target');
  mkdirSync(targetDir, { recursive: true });
  try {
    // v1: establish the target with the file at its shipped content, but drop the marker
    // afterward to simulate a project that predates the base store entirely.
    applyFromSource({ packageRoot: repoRoot, targetDir, ref: 'v1.0.0' });
    rmSync(path.join(targetDir, VERSION_MARKER_FILE));
    rmSync(path.join(targetDir, '.seedling', 'base'), { recursive: true, force: true });

    const gitignorePath = path.join(targetDir, '.gitignore');
    const shippedContent = readFileSync(gitignorePath, 'utf8');
    // The consumer edits a line that isn't touched by the upcoming shipped change below.
    writeFileSync(gitignorePath, shippedContent + 'my-local-tool-output/\n');

    // Without a backfill, the next apply has no base to three-way merge against.
    const beforePlan = applyFromSource({
      packageRoot: repoRoot,
      targetDir,
      ref: 'v1.0.1',
      dryRun: true,
    });
    assert.ok(beforePlan.conflict.includes('.gitignore'));

    backfillFromSource({ packageRoot: repoRoot, targetDir, paths: ['.gitignore'] });

    // Re-apply the consumer's edit on top of the now-recorded base (applyFromSource above
    // ran a dry run only, so the target file is still the consumer's edited version).
    assert.equal(readFileSync(gitignorePath, 'utf8'), shippedContent + 'my-local-tool-output/\n');

    const afterPlan = applyFromSource({ packageRoot: repoRoot, targetDir, ref: 'v1.0.1' });
    assert.ok(afterPlan.toMerge.includes('.gitignore'));
    assert.ok(!afterPlan.conflict.includes('.gitignore'));
    assert.ok(readFileSync(gitignorePath, 'utf8').includes('my-local-tool-output/'));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
