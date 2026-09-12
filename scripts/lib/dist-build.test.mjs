import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  mkdtempSync,
  mkdirSync,
  writeFileSync,
  rmSync,
  readFileSync,
  readdirSync,
  existsSync,
} from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  planBuild,
  buildDist,
  buildPackageJsonFragment,
  unaccountedManifestFiles,
  shippedManifestPaths,
  ownershipClass,
  ownershipClassificationProblems,
} from './dist-build.mjs';
import { MANIFEST } from './dist-manifest.mjs';
import { CONFLICT_DIR } from './dist-apply.mjs';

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

test('planBuild queues one copyDir op per manifest.directories entry, carrying its from/to', () => {
  const manifest = {
    copy: [],
    stub: {},
    merge: null,
    mergeKeys: [],
    directories: [{ from: 'skills', to: '.claude/skills' }],
  };
  const ops = planBuild(manifest, []);
  assert.deepEqual(ops, [{ type: 'copyDir', from: 'skills', to: '.claude/skills' }]);
});

test('planBuild treats every source entry nested under a directories entry\'s "from" as shipped, not excluded', () => {
  const manifest = {
    copy: [],
    stub: {},
    merge: null,
    mergeKeys: [],
    directories: [{ from: 'skills', to: '.claude/skills' }],
  };
  const ops = planBuild(manifest, [
    'skills/tdd/SKILL.md',
    'skills/tdd/refs/deep/note.md',
    'README.md',
  ]);
  assert.deepEqual(ops, [
    { type: 'copyDir', from: 'skills', to: '.claude/skills' },
    { type: 'exclude', path: 'README.md' },
  ]);
});

test('buildPackageJsonFragment keeps only the requested keys that are present', () => {
  const fragment = buildPackageJsonFragment(
    { name: 'seedling', scripts: { build: 'node build.mjs' }, dependencies: { foo: '^1.0.0' } },
    ['scripts', 'devDependencies'],
  );
  assert.deepEqual(fragment, { scripts: { build: 'node build.mjs' } });
});

test('buildPackageJsonFragment narrows scripts to the allowlist, dropping maintainer-only entries', () => {
  const fragment = buildPackageJsonFragment(
    {
      scripts: {
        'seed:index': 'node .seed/scripts/seed-index.mjs',
        build: 'node scripts/build.mjs',
        prepare: 'node scripts/build.mjs',
      },
    },
    ['scripts'],
    ['seed:index'],
  );
  assert.deepEqual(fragment, { scripts: { 'seed:index': 'node .seed/scripts/seed-index.mjs' } });
});

test('buildPackageJsonFragment ships the whole scripts object when no allowlist is given', () => {
  const fragment = buildPackageJsonFragment({ scripts: { build: 'node scripts/build.mjs' } }, [
    'scripts',
  ]);
  assert.deepEqual(fragment, { scripts: { build: 'node scripts/build.mjs' } });
});

test('buildPackageJsonFragment renames a { from, as } allowlist entry to its consumer-facing key', () => {
  const fragment = buildPackageJsonFragment(
    {
      scripts: {
        'test:scripts': 'node --test scripts/lib/*.test.mjs',
        'test:scripts:consumer': 'node node_modules/seedling/scripts/run-consumer-tests.mjs',
      },
    },
    ['scripts'],
    ['setup', { from: 'test:scripts:consumer', as: 'test:scripts' }],
  );
  assert.deepEqual(fragment, {
    scripts: {
      'test:scripts': 'node node_modules/seedling/scripts/run-consumer-tests.mjs',
    },
  });
});

test('buildPackageJsonFragment drops a { from, as } entry entirely when the source script is absent', () => {
  const fragment = buildPackageJsonFragment(
    { scripts: { setup: 'node scripts/setup.mjs' } },
    ['scripts'],
    ['setup', { from: 'test:scripts:consumer', as: 'test:scripts' }],
  );
  assert.deepEqual(fragment, { scripts: { setup: 'node scripts/setup.mjs' } });
});

test("the real manifest ships a test:scripts command that tests the consumer's own tree, and a separate test:scripts:consumer that verifies the installed copy", () => {
  const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
  const packageJson = JSON.parse(readFileSync(path.join(repoRoot, 'package.json'), 'utf8'));
  const fragment = buildPackageJsonFragment(
    packageJson,
    MANIFEST.mergeKeys,
    MANIFEST.consumerScripts,
  );
  assert.match(fragment.scripts['test:scripts'], /scripts\/lib\/\*\.test\.mjs/);
  assert.doesNotMatch(fragment.scripts['test:scripts'], /^node node_modules\/seedling\//);
  assert.match(fragment.scripts['test:scripts:consumer'], /^node node_modules\/seedling\//);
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

test('buildDist copies a directories entry as a whole tree at its "to" path, preserving nested structure', () => {
  const { root, sourceDir, outDir } = makeTempDirs();
  try {
    mkdirSync(path.join(sourceDir, 'skills', 'tdd', 'refs', 'deep'), { recursive: true });
    writeFileSync(path.join(sourceDir, 'skills', 'tdd', 'SKILL.md'), 'top-level skill file');
    writeFileSync(
      path.join(sourceDir, 'skills', 'tdd', 'refs', 'deep', 'note.md'),
      'nested reference',
    );
    writeFileSync(path.join(sourceDir, 'package.json'), JSON.stringify({ name: 'x' }));
    const manifest = {
      copy: [],
      stub: {},
      merge: null,
      mergeKeys: [],
      directories: [{ from: 'skills', to: '.claude/skills' }],
    };

    buildDist({ sourceDir, outDir, manifest });

    assert.equal(
      readFileSync(path.join(outDir, '.claude', 'skills', 'tdd', 'SKILL.md'), 'utf8'),
      'top-level skill file',
    );
    assert.equal(
      readFileSync(
        path.join(outDir, '.claude', 'skills', 'tdd', 'refs', 'deep', 'note.md'),
        'utf8',
      ),
      'nested reference',
    );
    assert.equal(existsSync(path.join(outDir, 'skills')), false);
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

test('a real build ships a non-empty .nvmrc', () => {
  const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
  const root = mkdtempSync(path.join(os.tmpdir(), 'dist-build-nvmrc-test-'));
  const outDir = path.join(root, 'dist');
  try {
    buildDist({ sourceDir: repoRoot, outDir, manifest: MANIFEST });

    assert.notEqual(readFileSync(path.join(outDir, '.nvmrc'), 'utf8').trim(), '');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('a real build ships a .gitignore that ignores the generated .seed/issues/INDEX.md', () => {
  const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
  const root = mkdtempSync(path.join(os.tmpdir(), 'dist-build-gitignore-test-'));
  const outDir = path.join(root, 'dist');
  try {
    buildDist({ sourceDir: repoRoot, outDir, manifest: MANIFEST });

    // The shipped .gitignore is a hand-maintained stub (dist-manifest.mjs), not built from
    // this repo's real .gitignore — see the comment above manifest.stub — so it can drift
    // from it silently. seed-index.mjs generates .seed/issues/INDEX.md locally and
    // seed-close.mjs never stages it, so a consumer needs the same ignore rule this repo
    // carries or the file sits untracked instead of cleanly ignored.
    const shipped = readFileSync(path.join(outDir, '.gitignore'), 'utf8');
    assert.match(shipped, /^\/\.seed\/issues\/INDEX\.md$/m);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('a real build ships a .gitignore that ignores the conflict side directory', () => {
  const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
  const root = mkdtempSync(path.join(os.tmpdir(), 'dist-build-gitignore-conflict-test-'));
  const outDir = path.join(root, 'dist');
  try {
    buildDist({ sourceDir: repoRoot, outDir, manifest: MANIFEST });

    // applyDist writes a merge-class conflict's side file under CONFLICT_DIR in the
    // consumer's own tree (see .seed/issues/apply-ownership/spec.md, "Conflicts are
    // written out, not discarded") — it must never show up as untracked drift.
    const shipped = readFileSync(path.join(outDir, '.gitignore'), 'utf8');
    const escapedConflictDir = CONFLICT_DIR.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    assert.match(shipped, new RegExp(`^/${escapedConflictDir}/$`, 'm'));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('a real build ships the whole skills/ tree into .claude/skills, including nested resources', () => {
  const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
  const root = mkdtempSync(path.join(os.tmpdir(), 'dist-build-skills-test-'));
  const outDir = path.join(root, 'dist');
  try {
    buildDist({ sourceDir: repoRoot, outDir, manifest: MANIFEST });

    assert.ok(existsSync(path.join(outDir, '.claude', 'skills', 'tdd', 'SKILL.md')));
    assert.ok(existsSync(path.join(outDir, '.claude', 'skills', 'LICENSE')));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('a real build ships no file under docs/ except the adr and explainers stubs, and ships every Harness doc under .seed/agents/docs/', () => {
  const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
  const root = mkdtempSync(path.join(os.tmpdir(), 'dist-build-docs-ownership-test-'));
  const outDir = path.join(root, 'dist');
  try {
    buildDist({ sourceDir: repoRoot, outDir, manifest: MANIFEST });

    function listFiles(dir) {
      if (!existsSync(dir)) return [];
      return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
        const full = path.join(dir, entry.name);
        return entry.isDirectory() ? listFiles(full) : [full];
      });
    }

    const shippedUnderDocs = listFiles(path.join(outDir, 'docs'))
      .map((f) => path.relative(outDir, f).split(path.sep).join('/'))
      .sort();
    assert.deepEqual(shippedUnderDocs, ['docs/adr/.gitkeep', 'docs/explainers/.gitkeep']);
    assert.equal(ownershipClass(MANIFEST, 'docs/adr/.gitkeep'), 'config');
    assert.equal(ownershipClass(MANIFEST, 'docs/explainers/.gitkeep'), 'config');

    for (const name of [
      'WORKFLOW.md',
      'domain.md',
      'issue-tracker.md',
      'tracker-internals.md',
      'wayfinding.md',
      'memory.md',
      'quality-gate-hooks.md',
      'triage-labels.md',
      'writing.md',
      'README.md',
    ]) {
      const shippedPath = `.seed/agents/docs/${name}`;
      assert.ok(
        existsSync(path.join(outDir, '.seed', 'agents', 'docs', name)),
        `expected ${shippedPath} to ship`,
      );
      assert.equal(ownershipClass(MANIFEST, shippedPath), 'harness');
    }
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('a real build never ships a script whose target file is missing from dist/', () => {
  const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
  const root = mkdtempSync(path.join(os.tmpdir(), 'dist-build-real-manifest-test-'));
  const outDir = path.join(root, 'dist');
  try {
    buildDist({ sourceDir: repoRoot, outDir, manifest: MANIFEST });

    const shippedPackageJson = JSON.parse(readFileSync(path.join(outDir, 'package.json'), 'utf8'));
    for (const command of Object.values(shippedPackageJson.scripts)) {
      for (const rawToken of command.split(/\s+/)) {
        // A CLI flag can carry its value as --flag=path.mjs (e.g. --test-reporter=<path>)
        // rather than as a bare token -- check the value, not the flag=value token itself.
        const flagValue = rawToken.match(/^--[\w-]+=(.+)$/)?.[1];
        const token = flagValue ?? rawToken;
        if (!token.endsWith('.mjs')) continue;
        // A glob token (e.g. scripts/lib/*.test.mjs) matching zero files is a harmless
        // no-op for `node --test` — only a concrete path is a hard failure if missing.
        if (token.includes('*')) continue;
        // The installed-copy scripts (test:scripts:consumer, and test:scripts:own's --test-reporter
        // once renamed to test:scripts -- see dist-manifest.mjs's consumerScripts comment)
        // deliberately resolve against node_modules/seedling, not dist/ -- that's the whole point
        // of ticket 09/harness-hardening-48, so neither is a candidate for this check.
        if (token.replace(/^\.\//, '').startsWith('node_modules/seedling/')) continue;
        assert.ok(
          existsSync(path.join(outDir, token)),
          `script command "${command}" references "${token}", which isn't in dist/`,
        );
      }
    }
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

const COVERAGE_MANIFEST = {
  copy: ['scripts/shipped.mjs'],
  exclude: ['scripts/maintainer-only.mjs'],
  stub: { 'scripts/generated.json': '[]\n' },
  directories: [{ from: 'skills', to: '.claude/skills' }],
};

test('unaccountedManifestFiles reports a monitored file no tier covers', () => {
  assert.deepEqual(
    unaccountedManifestFiles(COVERAGE_MANIFEST, ['scripts/forgotten.mjs'], ['scripts']),
    ['scripts/forgotten.mjs'],
  );
});

test('unaccountedManifestFiles counts the copy, exclude, and stub tiers as coverage', () => {
  const files = ['scripts/shipped.mjs', 'scripts/maintainer-only.mjs', 'scripts/generated.json'];
  assert.deepEqual(unaccountedManifestFiles(COVERAGE_MANIFEST, files, ['scripts']), []);
});

test('unaccountedManifestFiles counts a file inside a directories tree as covered', () => {
  assert.deepEqual(
    unaccountedManifestFiles(COVERAGE_MANIFEST, ['skills/a/SKILL.md'], ['scripts', 'skills']),
    [],
  );
});

test('unaccountedManifestFiles ignores files outside the monitored directories', () => {
  assert.deepEqual(unaccountedManifestFiles(COVERAGE_MANIFEST, ['README.md'], ['scripts']), []);
});

test('shippedManifestPaths lists copy, stub, the merge singleton, and each directory root', () => {
  const manifest = {
    copy: ['a.mjs'],
    stub: { 'b.json': '{}' },
    merge: 'package.json',
    directories: [{ from: 'skills', to: '.claude/skills', class: 'harness' }],
  };
  assert.deepEqual(shippedManifestPaths(manifest), ['a.mjs', 'b.json', 'package.json', 'skills']);
});

test("ownershipClass reads a directories entry's own class field", () => {
  const manifest = {
    copy: [],
    stub: {},
    directories: [{ from: 'skills', to: '.claude/skills', class: 'harness' }],
    classes: { harness: [], config: [], merge: [], package: [] },
  };
  assert.equal(ownershipClass(manifest, 'skills'), 'harness');
});

test('ownershipClass reports a shipped path claimed by no class as unclassified', () => {
  const manifest = {
    copy: ['a.mjs'],
    stub: {},
    classes: { harness: [], config: [], merge: [], package: [] },
  };
  assert.equal(ownershipClass(manifest, 'a.mjs'), 'unclassified');
});

test('ownershipClass reports a shipped path claimed by two classes as ambiguous', () => {
  const manifest = {
    copy: ['a.mjs'],
    stub: {},
    classes: { harness: ['a.mjs'], config: ['a.mjs'], merge: [], package: [] },
  };
  assert.equal(ownershipClass(manifest, 'a.mjs'), 'ambiguous');
});

test('ownershipClassificationProblems names an unclassified and an ambiguous path, and nothing else', () => {
  const manifest = {
    copy: ['unclassified.mjs', 'ambiguous.mjs', 'fine.mjs'],
    stub: {},
    classes: {
      harness: ['fine.mjs', 'ambiguous.mjs'],
      config: ['ambiguous.mjs'],
      merge: [],
      package: [],
    },
  };
  assert.deepEqual(ownershipClassificationProblems(manifest), [
    'unclassified.mjs: unclassified',
    'ambiguous.mjs: ambiguous',
  ]);
});

test('the real manifest classifies package.json as the package class', () => {
  assert.equal(ownershipClass(MANIFEST, 'package.json'), 'package');
});

test('the real manifest classifies a harness path, a config path, and a merge path correctly', () => {
  assert.equal(ownershipClass(MANIFEST, '.seed/agents/docs/domain.md'), 'harness');
  assert.equal(ownershipClass(MANIFEST, 'CLAUDE.md'), 'config');
  assert.equal(ownershipClass(MANIFEST, '.gitignore'), 'merge');
});

// The regression this guards is not a manifest typo but a build-output fact, so it asserts against
// a real build with the real manifest rather than a synthetic one. Seedling's own marker says
// `active` while this repo dogfoods the feature; a consumer's must still arrive off, because the
// opt-in is the feature's central promise (CLAUDE.md, .seed/agents/docs/memory.md, spec.md all state it).
test('a real build ships the memory marker off, whatever this repo has it set to', () => {
  const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
  const outDir = mkdtempSync(path.join(os.tmpdir(), 'dist-build-marker-'));
  try {
    buildDist({ sourceDir: repoRoot, outDir, manifest: MANIFEST });

    const built = readFileSync(path.join(outDir, '.seed', 'memory', 'state.json'), 'utf8');
    assert.equal(
      JSON.parse(built).state,
      'inactive',
      'the built tree would switch agent memory on for every consumer without them opting in',
    );
  } finally {
    rmSync(outDir, { recursive: true, force: true });
  }
});

test("a real build never carries this repo's own memory log", () => {
  const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
  const outDir = mkdtempSync(path.join(os.tmpdir(), 'dist-build-log-'));
  try {
    buildDist({ sourceDir: repoRoot, outDir, manifest: MANIFEST });
    assert.equal(
      existsSync(path.join(outDir, '.seed', 'memory', 'log.jsonl')),
      false,
      "seedling's own lessons would land in a consumer's digest under features they don't have",
    );
  } finally {
    rmSync(outDir, { recursive: true, force: true });
  }
});
