import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, readFileSync, existsSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { planBuild, buildDist, buildPackageJsonFragment } from './dist-build.mjs';

test('planBuild queues a copy op for every manifest.copy entry', () => {
  const manifest = { copy: ['a.txt', 'b.txt'], stub: {}, merge: null, mergeKeys: [] };
  const ops = planBuild(manifest, ['a.txt', 'b.txt']);
  assert.deepEqual(ops, [
    { type: 'copy', path: 'a.txt' },
    { type: 'copy', path: 'b.txt' },
  ]);
});

test('planBuild queues a stub op with the manifest-provided content for every manifest.stub entry', () => {
  const manifest = { copy: [], stub: { 'CONTEXT.md': 'blank' }, merge: null, mergeKeys: [] };
  const ops = planBuild(manifest, ['CONTEXT.md']);
  assert.deepEqual(ops, [{ type: 'stub', path: 'CONTEXT.md', content: 'blank' }]);
});

test('planBuild queues a merge op for the manifest.merge path', () => {
  const manifest = { copy: [], stub: {}, merge: 'package.json', mergeKeys: ['scripts'] };
  const ops = planBuild(manifest, ['package.json']);
  assert.deepEqual(ops, [{ type: 'merge', path: 'package.json' }]);
});

test('planBuild queues an exclude op for source entries not covered by copy/stub/merge', () => {
  const manifest = { copy: ['a.txt'], stub: {}, merge: null, mergeKeys: [] };
  const ops = planBuild(manifest, ['a.txt', 'README.md', 'docs/private.md']);
  assert.deepEqual(ops, [
    { type: 'copy', path: 'a.txt' },
    { type: 'exclude', path: 'README.md' },
    { type: 'exclude', path: 'docs/private.md' },
  ]);
});

test('buildPackageJsonFragment keeps only the requested keys that are present', () => {
  const fragment = buildPackageJsonFragment(
    { name: 'seedling', scripts: { build: 'node build.mjs' }, dependencies: { foo: '^1.0.0' } },
    ['scripts', 'devDependencies'],
  );
  assert.deepEqual(fragment, { scripts: { build: 'node build.mjs' } });
});

function makeTempDirs() {
  const root = mkdtempSync(path.join(os.tmpdir(), 'dist-build-test-'));
  const sourceDir = path.join(root, 'source');
  const outDir = path.join(root, 'dist');
  mkdirSync(sourceDir, { recursive: true });
  return { root, sourceDir, outDir };
}

test('buildDist copies as-is files byte-for-byte', () => {
  const { root, sourceDir, outDir } = makeTempDirs();
  try {
    mkdirSync(path.join(sourceDir, 'docs', 'agents'), { recursive: true });
    writeFileSync(path.join(sourceDir, 'docs', 'agents', 'domain.md'), 'domain docs content');
    writeFileSync(path.join(sourceDir, 'package.json'), JSON.stringify({ name: 'x' }));

    const manifest = {
      copy: ['docs/agents/domain.md'],
      stub: {},
      merge: null,
      mergeKeys: [],
    };

    buildDist({ sourceDir, outDir, manifest });

    assert.equal(
      readFileSync(path.join(outDir, 'docs', 'agents', 'domain.md'), 'utf8'),
      'domain docs content',
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('buildDist writes stub files with their manifest content, ignoring any source content', () => {
  const { root, sourceDir, outDir } = makeTempDirs();
  try {
    writeFileSync(path.join(sourceDir, 'package.json'), JSON.stringify({ name: 'x' }));
    const manifest = {
      copy: [],
      stub: { 'CONTEXT.md': 'blank template\n' },
      merge: null,
      mergeKeys: [],
    };

    buildDist({ sourceDir, outDir, manifest });

    assert.equal(readFileSync(path.join(outDir, 'CONTEXT.md'), 'utf8'), 'blank template\n');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('buildDist reduces package.json to only the merge-tier keys', () => {
  const { root, sourceDir, outDir } = makeTempDirs();
  try {
    writeFileSync(
      path.join(sourceDir, 'package.json'),
      JSON.stringify({
        name: 'seedling',
        private: true,
        scripts: { build: 'node scripts/build.mjs' },
        devDependencies: { eslint: '^10.0.0' },
        dependencies: { express: '^5.0.0' },
      }),
    );
    const manifest = {
      copy: [],
      stub: {},
      merge: 'package.json',
      mergeKeys: ['scripts', 'devDependencies'],
    };

    buildDist({ sourceDir, outDir, manifest });

    const fragment = JSON.parse(readFileSync(path.join(outDir, 'package.json'), 'utf8'));
    assert.deepEqual(fragment, {
      scripts: { build: 'node scripts/build.mjs' },
      devDependencies: { eslint: '^10.0.0' },
    });
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('buildDist leaves excluded source files absent from dist entirely', () => {
  const { root, sourceDir, outDir } = makeTempDirs();
  try {
    writeFileSync(path.join(sourceDir, 'package.json'), JSON.stringify({ name: 'x' }));
    writeFileSync(path.join(sourceDir, 'README.md'), 'do not ship me');
    const manifest = { copy: [], stub: {}, merge: null, mergeKeys: [] };

    buildDist({ sourceDir, outDir, manifest });

    assert.equal(existsSync(path.join(outDir, 'README.md')), false);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('buildDist clears a pre-existing outDir before rebuilding', () => {
  const { root, sourceDir, outDir } = makeTempDirs();
  try {
    mkdirSync(outDir, { recursive: true });
    writeFileSync(path.join(outDir, 'stale.txt'), 'leftover from a previous build');
    writeFileSync(path.join(sourceDir, 'package.json'), JSON.stringify({ name: 'x' }));
    const manifest = { copy: [], stub: {}, merge: null, mergeKeys: [] };

    buildDist({ sourceDir, outDir, manifest });

    assert.equal(existsSync(path.join(outDir, 'stale.txt')), false);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
