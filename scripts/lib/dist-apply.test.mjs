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
import { spawn } from 'node:child_process';
import {
  planApply,
  applyDist,
  applyFromSource,
  withBuiltDist,
  diffAgainstShipped,
  mergePackageJson,
  relativeImportSpecifiers,
  threeWayMerge,
  VERSION_MARKER_FILE,
  LEGACY_VERSION_MARKER_FILE,
  BASE_STORE_DIR,
  CONFLICT_DIR,
  contentHash,
} from './dist-apply.mjs';
import { MANIFEST } from './dist-manifest.mjs';
import { createForceResolver } from './force-resolver.mjs';
import { fileURLToPath } from 'node:url';

test('planApply queues files missing from the target as toCreate, without calling classify', () => {
  const plan = planApply(['a.txt', 'b.txt'], [], () => {
    throw new Error('classify should not be called for missing entries');
  });
  assert.deepEqual(plan.toCreate, ['a.txt', 'b.txt']);
  assert.deepEqual(plan.toUpdate, []);
  assert.deepEqual(plan.conflict, []);
});

test('planApply routes existing target files by classification', () => {
  const classify = (p) => ({ a: 'matchesLastApplied', b: 'conflict' })[p];
  const plan = planApply(['a', 'b'], ['a', 'b'], classify);
  assert.deepEqual(plan.toUpdate, ['a']);
  assert.deepEqual(plan.conflict, ['b']);
});

// Locks in the plan's fixed field set — no `skip` field survives, and no field for this
// is added or removed without this test naming it (see .seed/issues/apply-ownership/spec.md,
// "The `skipped` outcome disappears").
test('planApply exposes exactly the fixed set of outcome fields, with no skip field', () => {
  const plan = planApply([], [], () => {});
  assert.deepEqual(
    Object.keys(plan).sort(),
    [
      'collision',
      'conflict',
      'kept',
      'mergePackageJson',
      'toCreate',
      'toMerge',
      'toOverwrite',
      'toRepair',
      'toUpdate',
    ].sort(),
  );
});

test('planApply never routes package.json through the general file plan, only sets mergePackageJson', () => {
  const plan = planApply(['package.json', 'a.txt'], [], () => {
    throw new Error('classify should not be called for missing entries');
  });
  assert.equal(plan.mergePackageJson, true);
  assert.deepEqual(plan.toCreate, ['a.txt']);
});

test('planApply leaves mergePackageJson false when dist has no package.json', () => {
  const plan = planApply(['a.txt'], [], () => 'matchesLastApplied');
  assert.equal(plan.mergePackageJson, false);
});

test('mergePackageJson adds a seedling-owned script the consumer does not have', () => {
  const merged = mergePackageJson({ scripts: {} }, { scripts: { 'seed:index': 'node x.mjs' } }, [
    'scripts',
  ]);
  assert.deepEqual(merged.scripts, { 'seed:index': 'node x.mjs' });
});

test('mergePackageJson updates a seedling-owned script that changed upstream', () => {
  const merged = mergePackageJson(
    { scripts: { 'seed:index': 'node old.mjs' } },
    { scripts: { 'seed:index': 'node new.mjs' } },
    ['scripts'],
  );
  assert.deepEqual(merged.scripts, { 'seed:index': 'node new.mjs' });
});

test('mergePackageJson leaves a consumer-added script key alone', () => {
  const merged = mergePackageJson(
    { scripts: { build: 'webpack' } },
    { scripts: { 'seed:index': 'node x.mjs' } },
    ['scripts'],
  );
  assert.deepEqual(merged.scripts, { build: 'webpack', 'seed:index': 'node x.mjs' });
});

test('mergePackageJson never touches keys outside mergeKeys, e.g. name/private/dependencies', () => {
  const merged = mergePackageJson(
    { name: 'consumer-app', private: true, dependencies: { react: '^19.0.0' } },
    { scripts: { 'seed:index': 'node x.mjs' }, devDependencies: { eslint: '^10.0.0' } },
    ['scripts', 'devDependencies'],
  );
  assert.equal(merged.name, 'consumer-app');
  assert.equal(merged.private, true);
  assert.deepEqual(merged.dependencies, { react: '^19.0.0' });
});

const MERGE_BASE = 'alpha\nbeta\ngamma\ndelta\nepsilon\n';

test('threeWayMerge cleanly combines edits that touch different lines', () => {
  const local = Buffer.from('alpha EDITED\nbeta\ngamma\ndelta\nepsilon\n');
  const incoming = Buffer.from('alpha\nbeta\ngamma\ndelta\nepsilon UPDATED\n');

  const result = threeWayMerge({ base: Buffer.from(MERGE_BASE), local, incoming });

  assert.equal(result.status, 'merged');
  assert.equal(
    result.content.toString('utf8'),
    'alpha EDITED\nbeta\ngamma\ndelta\nepsilon UPDATED\n',
  );
});

test('threeWayMerge reports a conflict when both sides change the same line', () => {
  const local = Buffer.from('alpha LOCAL\nbeta\ngamma\ndelta\nepsilon\n');
  const incoming = Buffer.from('alpha INCOMING\nbeta\ngamma\ndelta\nepsilon\n');

  const result = threeWayMerge({ base: Buffer.from(MERGE_BASE), local, incoming });

  assert.equal(result.status, 'conflict');
});

test('threeWayMerge labels conflict markers with `label`, not the scratch temp file path', () => {
  const local = Buffer.from('alpha LOCAL\nbeta\ngamma\ndelta\nepsilon\n');
  const incoming = Buffer.from('alpha INCOMING\nbeta\ngamma\ndelta\nepsilon\n');

  const result = threeWayMerge({
    base: Buffer.from(MERGE_BASE),
    local,
    incoming,
    label: 'docs/agents/x.md',
  });

  const content = result.content.toString('utf8');
  assert.match(content, /<<<<<<< docs\/agents\/x\.md \(yours\)/);
  assert.match(content, />>>>>>> docs\/agents\/x\.md \(incoming\)/);
  assert.ok(!content.includes(os.tmpdir()));
});

test('threeWayMerge reports unavailable when the merge engine cannot be spawned, without throwing', () => {
  const spawnMergeFile = () => ({
    error: Object.assign(new Error('spawn git ENOENT'), { code: 'ENOENT' }),
  });

  const result = threeWayMerge({
    base: Buffer.from(MERGE_BASE),
    local: Buffer.from(MERGE_BASE),
    incoming: Buffer.from(MERGE_BASE),
    spawnMergeFile,
  });

  assert.equal(result.status, 'unavailable');
});

function makeTempDirs() {
  const root = mkdtempSync(path.join(os.tmpdir(), 'dist-apply-test-'));
  const distDir = path.join(root, 'dist');
  const targetDir = path.join(root, 'target');
  mkdirSync(distDir, { recursive: true });
  mkdirSync(targetDir, { recursive: true });
  return { root, distDir, targetDir };
}

test('applyDist creates every dist file on a first run against an empty target', () => {
  const { root, distDir, targetDir } = makeTempDirs();
  try {
    mkdirSync(path.join(distDir, 'docs'), { recursive: true });
    writeFileSync(path.join(distDir, 'doc.md'), 'root tooling doc');
    writeFileSync(path.join(distDir, 'docs', 'agents.md'), 'agent doc');
    writeFileSync(path.join(distDir, 'package.json'), JSON.stringify({ scripts: { x: 'node x' } }));

    const plan = applyDist({ distDir, targetDir, ref: 'v1.0.0' });

    assert.deepEqual(plan.toCreate.sort(), ['doc.md', 'docs/agents.md']);
    assert.equal(plan.mergePackageJson, true);
    assert.equal(readFileSync(path.join(targetDir, 'doc.md'), 'utf8'), 'root tooling doc');
    assert.equal(readFileSync(path.join(targetDir, 'docs', 'agents.md'), 'utf8'), 'agent doc');

    const targetPackageJson = JSON.parse(
      readFileSync(path.join(targetDir, 'package.json'), 'utf8'),
    );
    assert.deepEqual(targetPackageJson.scripts, { x: 'node x' });

    const marker = JSON.parse(readFileSync(path.join(targetDir, VERSION_MARKER_FILE), 'utf8'));
    assert.equal(marker.ref, 'v1.0.0');
    assert.ok(marker.files['doc.md']);
    assert.ok(marker.files['docs/agents.md']);
    assert.ok(marker.files['package.json']);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('applyDist with dryRun computes the plan without writing anything', () => {
  const { root, distDir, targetDir } = makeTempDirs();
  try {
    writeFileSync(path.join(distDir, 'doc.md'), 'root tooling doc');
    writeFileSync(path.join(distDir, 'package.json'), JSON.stringify({ scripts: {} }));

    const plan = applyDist({ distDir, targetDir, dryRun: true });

    assert.deepEqual(plan.toCreate, ['doc.md']);
    assert.equal(existsSync(path.join(targetDir, 'doc.md')), false);
    assert.equal(existsSync(path.join(targetDir, VERSION_MARKER_FILE)), false);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('applyDist migrates a target with only the legacy .seedling-version marker to .seedling/version on the first live run', () => {
  const { root, distDir, targetDir } = makeTempDirs();
  try {
    writeFileSync(path.join(distDir, 'kept-same.md'), 'unchanged content\n');
    writeFileSync(path.join(distDir, 'new-file.md'), 'brand new\n');
    writeFileSync(path.join(targetDir, 'kept-same.md'), 'unchanged content\n');

    const legacyMarker = {
      ref: 'v0.9.0',
      appliedAt: '2020-01-01T00:00:00.000Z',
      files: { 'kept-same.md': contentHash(Buffer.from('unchanged content\n')) },
    };
    writeFileSync(
      path.join(targetDir, LEGACY_VERSION_MARKER_FILE),
      JSON.stringify(legacyMarker, null, 2) + '\n',
    );

    const plan = applyDist({ distDir, targetDir, ref: 'v1.0.0' });

    assert.deepEqual(plan.toCreate, ['new-file.md']);
    assert.deepEqual(plan.toUpdate, ['kept-same.md']);
    assert.equal(existsSync(path.join(targetDir, LEGACY_VERSION_MARKER_FILE)), false);

    const marker = JSON.parse(readFileSync(path.join(targetDir, VERSION_MARKER_FILE), 'utf8'));
    assert.equal(marker.files['kept-same.md'], legacyMarker.files['kept-same.md']);
    assert.ok(marker.files['new-file.md']);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('applyDist under dryRun leaves a legacy-only marker completely untouched', () => {
  const { root, distDir, targetDir } = makeTempDirs();
  try {
    writeFileSync(path.join(distDir, 'doc.md'), 'shipped content\n');
    writeFileSync(path.join(targetDir, 'doc.md'), 'shipped content\n');

    const legacyMarker = {
      ref: 'v0.9.0',
      appliedAt: '2020-01-01T00:00:00.000Z',
      files: { 'doc.md': contentHash(Buffer.from('shipped content\n')) },
    };
    const legacyContent = JSON.stringify(legacyMarker, null, 2) + '\n';
    writeFileSync(path.join(targetDir, LEGACY_VERSION_MARKER_FILE), legacyContent);

    const plan = applyDist({ distDir, targetDir, dryRun: true });

    assert.deepEqual(plan.toUpdate, ['doc.md']);
    assert.equal(existsSync(path.join(targetDir, VERSION_MARKER_FILE)), false);
    assert.equal(
      readFileSync(path.join(targetDir, LEGACY_VERSION_MARKER_FILE), 'utf8'),
      legacyContent,
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('applyDist with neither marker file present reads empty and leaves only .seedling/version after a live run', () => {
  const { root, distDir, targetDir } = makeTempDirs();
  try {
    writeFileSync(path.join(distDir, 'doc.md'), 'shipped content\n');

    const plan = applyDist({ distDir, targetDir, ref: 'v1.0.0' });

    assert.deepEqual(plan.toCreate, ['doc.md']);
    assert.equal(existsSync(path.join(targetDir, VERSION_MARKER_FILE)), true);
    assert.equal(existsSync(path.join(targetDir, LEGACY_VERSION_MARKER_FILE)), false);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('applyDist reads .seedling/version and ignores a leftover legacy marker when both exist, then removes the legacy file', () => {
  const { root, distDir, targetDir } = makeTempDirs();
  try {
    writeFileSync(path.join(distDir, 'doc.md'), 'shipped content\n');
    applyDist({ distDir, targetDir, ref: 'v1.0.0' });
    assert.equal(existsSync(path.join(targetDir, LEGACY_VERSION_MARKER_FILE)), false);

    // A leftover legacy file next to the already-migrated marker (e.g. hand-restored) whose
    // content would misclassify doc.md as a fresh install if it were consulted instead of
    // .seedling/version.
    writeFileSync(
      path.join(targetDir, LEGACY_VERSION_MARKER_FILE),
      JSON.stringify({ ref: null, appliedAt: null, files: {} }, null, 2) + '\n',
    );

    writeFileSync(path.join(distDir, 'doc.md'), 'second version\n');
    const plan = applyDist({ distDir, targetDir, ref: 'v1.1.0' });

    assert.deepEqual(plan.toUpdate, ['doc.md']);
    assert.equal(existsSync(path.join(targetDir, LEGACY_VERSION_MARKER_FILE)), false);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('applyDist updates a target file unchanged since last apply when dist content differs', () => {
  const { root, distDir, targetDir } = makeTempDirs();
  try {
    writeFileSync(path.join(distDir, 'doc.md'), 'first version');
    applyDist({ distDir, targetDir, ref: 'v1.0.0' });

    writeFileSync(path.join(distDir, 'doc.md'), 'second version');
    const plan = applyDist({ distDir, targetDir, ref: 'v1.1.0' });

    assert.deepEqual(plan.toUpdate, ['doc.md']);
    assert.equal(readFileSync(path.join(targetDir, 'doc.md'), 'utf8'), 'second version');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('applyDist leaves a conflicting file untouched and writes the merge markers to the conflict side directory', () => {
  const { root, distDir, targetDir } = makeTempDirs();
  try {
    writeFileSync(path.join(distDir, 'doc.md'), 'first version');
    applyDist({ distDir, targetDir, ref: 'v1.0.0' });

    writeFileSync(path.join(targetDir, 'doc.md'), 'the consumer customized this');
    writeFileSync(path.join(distDir, 'doc.md'), 'second version');
    const plan = applyDist({ distDir, targetDir, ref: 'v1.1.0' });

    assert.deepEqual(plan.conflict, ['doc.md']);
    assert.equal(plan.conflictReason['doc.md'], 'markers');
    assert.equal(
      readFileSync(path.join(targetDir, 'doc.md'), 'utf8'),
      'the consumer customized this',
    );
    const sideContent = readFileSync(path.join(targetDir, CONFLICT_DIR, 'doc.md'), 'utf8');
    assert.match(sideContent, /<<<<<<< doc\.md \(yours\)/);
    assert.match(sideContent, /=======/);
    assert.match(sideContent, />>>>>>> doc\.md \(incoming\)/);
    // git merge-file labels conflict markers with the scratch temp file's own path by
    // default — meaningless once that directory is deleted — so the caller must override
    // it with something the consumer can actually read.
    assert.ok(!sideContent.includes(os.tmpdir()));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('applyDist keeps a conflicting file unresolved forever, even across repeated runs', () => {
  const { root, distDir, targetDir } = makeTempDirs();
  try {
    writeFileSync(path.join(distDir, 'doc.md'), 'first version');
    applyDist({ distDir, targetDir, ref: 'v1.0.0' });

    writeFileSync(path.join(targetDir, 'doc.md'), 'the consumer customized this');
    applyDist({ distDir, targetDir, ref: 'v1.1.0' });

    writeFileSync(path.join(distDir, 'doc.md'), 'third version');
    const plan = applyDist({ distDir, targetDir, ref: 'v1.2.0' });

    assert.deepEqual(plan.conflict, ['doc.md']);
    assert.equal(
      readFileSync(path.join(targetDir, 'doc.md'), 'utf8'),
      'the consumer customized this',
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('applyDist merges a locally-edited file cleanly when the edit and the upstream change touch different lines', () => {
  const { root, distDir, targetDir } = makeTempDirs();
  try {
    writeFileSync(path.join(distDir, 'doc.md'), MERGE_BASE);
    applyDist({ distDir, targetDir, ref: 'v1.0.0' });

    writeFileSync(path.join(targetDir, 'doc.md'), 'alpha EDITED\nbeta\ngamma\ndelta\nepsilon\n');
    writeFileSync(path.join(distDir, 'doc.md'), 'alpha\nbeta\ngamma\ndelta\nepsilon UPDATED\n');
    const plan = applyDist({ distDir, targetDir, ref: 'v1.1.0' });

    assert.deepEqual(plan.toMerge, ['doc.md']);
    assert.deepEqual(plan.conflict, []);
    assert.equal(
      readFileSync(path.join(targetDir, 'doc.md'), 'utf8'),
      'alpha EDITED\nbeta\ngamma\ndelta\nepsilon UPDATED\n',
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('applyDist merges the same consumer edit again on a later release, so it survives repeated releases', () => {
  const { root, distDir, targetDir } = makeTempDirs();
  try {
    writeFileSync(path.join(distDir, 'doc.md'), MERGE_BASE);
    applyDist({ distDir, targetDir, ref: 'v1.0.0' });

    writeFileSync(path.join(targetDir, 'doc.md'), 'alpha EDITED\nbeta\ngamma\ndelta\nepsilon\n');
    writeFileSync(path.join(distDir, 'doc.md'), 'alpha\nbeta\ngamma\ndelta\nepsilon UPDATED\n');
    applyDist({ distDir, targetDir, ref: 'v1.1.0' });

    // A second release changes yet another, still-separate line. If the marker had
    // recorded the merged blend itself instead of the plain incoming content, this run
    // would see current === marker and silently overwrite via toUpdate, destroying the
    // consumer's edit — this is the regression this test locks in.
    writeFileSync(
      path.join(distDir, 'doc.md'),
      'alpha\nbeta\ngamma\ndelta CHANGED\nepsilon UPDATED\n',
    );
    const plan = applyDist({ distDir, targetDir, ref: 'v1.2.0' });

    assert.deepEqual(plan.toMerge, ['doc.md']);
    assert.deepEqual(plan.toUpdate, []);
    assert.equal(
      readFileSync(path.join(targetDir, 'doc.md'), 'utf8'),
      'alpha EDITED\nbeta\ngamma\ndelta CHANGED\nepsilon UPDATED\n',
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('applyDist leaves an overlapping conflict byte-for-byte untouched, with no partial write and no conflict markers', () => {
  const { root, distDir, targetDir } = makeTempDirs();
  try {
    writeFileSync(path.join(distDir, 'doc.md'), MERGE_BASE);
    applyDist({ distDir, targetDir, ref: 'v1.0.0' });

    writeFileSync(path.join(targetDir, 'doc.md'), 'alpha LOCAL\nbeta\ngamma\ndelta\nepsilon\n');
    writeFileSync(path.join(distDir, 'doc.md'), 'alpha INCOMING\nbeta\ngamma\ndelta\nepsilon\n');
    const plan = applyDist({ distDir, targetDir, ref: 'v1.1.0' });

    assert.deepEqual(plan.conflict, ['doc.md']);
    assert.deepEqual(plan.toMerge, []);
    const content = readFileSync(path.join(targetDir, 'doc.md'), 'utf8');
    assert.equal(content, 'alpha LOCAL\nbeta\ngamma\ndelta\nepsilon\n');
    assert.ok(!content.includes('<<<<<<<'));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('applyDist reports a marker-less merge-class edit as a conflict, with a two-way diff in the side file, no merge attempted', () => {
  const { root, distDir, targetDir } = makeTempDirs();
  try {
    writeFileSync(path.join(distDir, 'doc.md'), MERGE_BASE);
    applyDist({ distDir, targetDir, ref: 'v1.0.0' });

    // Simulate a pre-feature divergence: the marker entry exists (this file was applied
    // before), but its base blob was never stored (or has since been pruned) — a real
    // .seedling-version predating the base store looks exactly like this.
    rmSync(path.join(targetDir, BASE_STORE_DIR), { recursive: true, force: true });

    writeFileSync(path.join(targetDir, 'doc.md'), 'alpha EDITED\nbeta\ngamma\ndelta\nepsilon\n');
    writeFileSync(path.join(distDir, 'doc.md'), 'alpha\nbeta\ngamma\ndelta\nepsilon UPDATED\n');
    const plan = applyDist({ distDir, targetDir, ref: 'v1.1.0' });

    assert.deepEqual(plan.conflict, ['doc.md']);
    assert.equal(plan.conflictReason['doc.md'], 'two-way');
    assert.deepEqual(plan.toMerge, []);
    assert.equal(
      readFileSync(path.join(targetDir, 'doc.md'), 'utf8'),
      'alpha EDITED\nbeta\ngamma\ndelta\nepsilon\n',
    );

    const sideContent = readFileSync(path.join(targetDir, CONFLICT_DIR, 'doc.md'), 'utf8');
    assert.match(sideContent.split('\n')[0], /only a two-way diff was possible/i);
    assert.match(sideContent, /^-alpha EDITED$/m);
    assert.match(sideContent, /^\+alpha$/m);
    assert.ok(!sideContent.includes('<<<<<<<'));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('applyDist stores a base blob for every write — created, updated, repaired, and merged alike', () => {
  const { root, distDir, targetDir } = makeTempDirs();
  try {
    writeFileSync(path.join(distDir, 'doc.md'), MERGE_BASE);
    const createPlan = applyDist({ distDir, targetDir, ref: 'v1.0.0' });
    const createdHash = JSON.parse(readFileSync(path.join(targetDir, VERSION_MARKER_FILE), 'utf8'))
      .files['doc.md'];
    assert.deepEqual(createPlan.toCreate, ['doc.md']);
    assert.ok(existsSync(path.join(targetDir, BASE_STORE_DIR, createdHash)));

    writeFileSync(path.join(distDir, 'doc.md'), MERGE_BASE + 'zeta\n');
    const updatePlan = applyDist({ distDir, targetDir, ref: 'v1.1.0' });
    const updatedHash = JSON.parse(readFileSync(path.join(targetDir, VERSION_MARKER_FILE), 'utf8'))
      .files['doc.md'];
    assert.deepEqual(updatePlan.toUpdate, ['doc.md']);
    assert.ok(existsSync(path.join(targetDir, BASE_STORE_DIR, updatedHash)));

    writeFileSync(
      path.join(targetDir, 'doc.md'),
      'alpha EDITED\nbeta\ngamma\ndelta\nepsilon\nzeta\n',
    );
    writeFileSync(path.join(distDir, 'doc.md'), MERGE_BASE + 'zeta UPDATED\n');
    const mergePlan = applyDist({ distDir, targetDir, ref: 'v1.2.0' });
    const mergedRoundHash = JSON.parse(
      readFileSync(path.join(targetDir, VERSION_MARKER_FILE), 'utf8'),
    ).files['doc.md'];
    assert.deepEqual(mergePlan.toMerge, ['doc.md']);
    assert.ok(existsSync(path.join(targetDir, BASE_STORE_DIR, mergedRoundHash)));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('applyDist merges a CRLF local variant against the LF base/incoming without line-ending-only conflicts, writing LF', () => {
  const { root, distDir, targetDir } = makeTempDirs();
  try {
    writeFileSync(path.join(distDir, 'doc.md'), MERGE_BASE);
    applyDist({ distDir, targetDir, ref: 'v1.0.0' });

    // Windows tooling turned the whole tree CRLF; the consumer's genuine edit rides
    // along on line one.
    writeFileSync(
      path.join(targetDir, 'doc.md'),
      'alpha EDITED\r\nbeta\r\ngamma\r\ndelta\r\nepsilon\r\n',
    );
    writeFileSync(path.join(distDir, 'doc.md'), 'alpha\nbeta\ngamma\ndelta\nepsilon UPDATED\n');
    const plan = applyDist({ distDir, targetDir, ref: 'v1.1.0' });

    assert.deepEqual(plan.toMerge, ['doc.md']);
    assert.deepEqual(plan.conflict, []);
    assert.equal(
      readFileSync(path.join(targetDir, 'doc.md'), 'utf8'),
      'alpha EDITED\nbeta\ngamma\ndelta\nepsilon UPDATED\n',
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('applyDist counts a cleanly merged .mjs file as written for the broken-import guard', () => {
  const { root, distDir, targetDir } = makeTempDirs();
  try {
    mkdirSync(path.join(distDir, 'lib'), { recursive: true });
    writeFileSync(path.join(distDir, 'lib', 'dep.mjs'), MERGE_BASE);
    writeFileSync(
      path.join(distDir, 'lib', 'entry.mjs'),
      "import { unused } from './missing-sibling.mjs';\n",
    );
    applyDist({ distDir, targetDir, ref: 'v1.0.0' });

    // The consumer edits one line of dep.mjs; upstream, independently, changes a
    // different line of dep.mjs and rewrites entry.mjs to import a file that was never
    // shipped — dep.mjs merges cleanly, so it must not appear in brokenImports (it isn't
    // a conflict), while the genuinely missing import is irrelevant to this guard (it only
    // flags imports of files apply itself left stale).
    writeFileSync(
      path.join(targetDir, 'lib', 'dep.mjs'),
      'alpha EDITED\nbeta\ngamma\ndelta\nepsilon\n',
    );
    writeFileSync(
      path.join(distDir, 'lib', 'dep.mjs'),
      'alpha\nbeta\ngamma\ndelta\nepsilon UPDATED\n',
    );
    const plan = applyDist({ distDir, targetDir, ref: 'v1.1.0' });

    assert.deepEqual(plan.toMerge, ['lib/dep.mjs']);
    assert.deepEqual(plan.brokenImports, []);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('applyDist degrades to conflict-and-report when the merge engine cannot be spawned, flagging it explicitly', () => {
  const { root, distDir, targetDir } = makeTempDirs();
  try {
    writeFileSync(path.join(distDir, 'doc.md'), MERGE_BASE);
    applyDist({ distDir, targetDir, ref: 'v1.0.0' });

    writeFileSync(path.join(targetDir, 'doc.md'), 'alpha EDITED\nbeta\ngamma\ndelta\nepsilon\n');
    writeFileSync(path.join(distDir, 'doc.md'), 'alpha\nbeta\ngamma\ndelta\nepsilon UPDATED\n');
    const spawnMergeFile = () => ({
      error: Object.assign(new Error('spawn git ENOENT'), { code: 'ENOENT' }),
    });
    const plan = applyDist({ distDir, targetDir, ref: 'v1.1.0', spawnMergeFile });

    assert.deepEqual(plan.conflict, ['doc.md']);
    assert.deepEqual(plan.toMerge, []);
    assert.equal(plan.mergeEngineUnavailable, true);
    assert.equal(plan.conflictReason['doc.md'], 'unavailable');
    assert.equal(
      readFileSync(path.join(targetDir, 'doc.md'), 'utf8'),
      'alpha EDITED\nbeta\ngamma\ndelta\nepsilon\n',
    );
    const sideContent = readFileSync(path.join(targetDir, CONFLICT_DIR, 'doc.md'), 'utf8');
    assert.match(sideContent, /git merge-file could not be run/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('applyDist with dryRun classifies a clean merge and a conflict without writing anything', () => {
  const { root, distDir, targetDir } = makeTempDirs();
  try {
    writeFileSync(path.join(distDir, 'merge-me.md'), MERGE_BASE);
    writeFileSync(path.join(distDir, 'conflict-me.md'), MERGE_BASE);
    applyDist({ distDir, targetDir, ref: 'v1.0.0' });

    writeFileSync(
      path.join(targetDir, 'merge-me.md'),
      'alpha EDITED\nbeta\ngamma\ndelta\nepsilon\n',
    );
    writeFileSync(
      path.join(distDir, 'merge-me.md'),
      'alpha\nbeta\ngamma\ndelta\nepsilon UPDATED\n',
    );
    writeFileSync(
      path.join(targetDir, 'conflict-me.md'),
      'alpha LOCAL\nbeta\ngamma\ndelta\nepsilon\n',
    );
    writeFileSync(
      path.join(distDir, 'conflict-me.md'),
      'alpha INCOMING\nbeta\ngamma\ndelta\nepsilon\n',
    );

    const plan = applyDist({ distDir, targetDir, ref: 'v1.1.0', dryRun: true });

    assert.deepEqual(plan.toMerge, ['merge-me.md']);
    assert.deepEqual(plan.conflict, ['conflict-me.md']);
    assert.equal(
      readFileSync(path.join(targetDir, 'merge-me.md'), 'utf8'),
      'alpha EDITED\nbeta\ngamma\ndelta\nepsilon\n',
    );
    assert.equal(
      readFileSync(path.join(targetDir, 'conflict-me.md'), 'utf8'),
      'alpha LOCAL\nbeta\ngamma\ndelta\nepsilon\n',
    );
    // A dry run computes the plan only — see the comment above the conflict-dir rebuild in
    // applyDist — so no side file exists yet for a conflict a dry run merely reported.
    assert.equal(existsSync(path.join(targetDir, CONFLICT_DIR)), false);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('applyDist with dryRun leaves a stale conflict side file from an earlier real apply untouched', () => {
  const { root, distDir, targetDir } = makeTempDirs();
  try {
    writeFileSync(path.join(distDir, 'doc.md'), 'first version');
    applyDist({ distDir, targetDir, ref: 'v1.0.0' });
    writeFileSync(path.join(targetDir, 'doc.md'), 'the consumer customized this');
    writeFileSync(path.join(distDir, 'doc.md'), 'second version');
    applyDist({ distDir, targetDir, ref: 'v1.1.0' });
    assert.ok(existsSync(path.join(targetDir, CONFLICT_DIR, 'doc.md')));

    // The consumer resolves it by hand, but only a dry run is run afterward — a dry run
    // must not clean up on the real apply's behalf, since it never writes anything.
    writeFileSync(path.join(targetDir, 'doc.md'), 'second version');
    applyDist({ distDir, targetDir, ref: 'v1.2.0', dryRun: true });

    assert.ok(existsSync(path.join(targetDir, CONFLICT_DIR, 'doc.md')));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('applyDist empties the conflict side directory at the start of a real apply, dropping a stale entry before the new report prints', () => {
  const { root, distDir, targetDir } = makeTempDirs();
  try {
    writeFileSync(path.join(distDir, 'doc.md'), 'first version');
    applyDist({ distDir, targetDir, ref: 'v1.0.0' });
    writeFileSync(path.join(targetDir, 'doc.md'), 'the consumer customized this');
    writeFileSync(path.join(distDir, 'doc.md'), 'second version');
    applyDist({ distDir, targetDir, ref: 'v1.1.0' });
    assert.ok(existsSync(path.join(targetDir, CONFLICT_DIR, 'doc.md')));

    // The consumer resolves the conflict by hand, matching whatever dist now ships —
    // nothing conflicts on the next apply, so the stale side file must be gone, not just
    // shadowed by an empty plan.conflict.
    writeFileSync(path.join(targetDir, 'doc.md'), 'second version');
    const plan = applyDist({ distDir, targetDir, ref: 'v1.2.0' });

    assert.deepEqual(plan.conflict, []);
    assert.equal(existsSync(path.join(targetDir, CONFLICT_DIR, 'doc.md')), false);
    // Nothing conflicted this run, so the rebuilt directory holds nothing at all — not
    // merely missing the stale file.
    assert.equal(existsSync(path.join(targetDir, CONFLICT_DIR)), false);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('applyDist interrupted after writing files still records their checksums, so the next run updates instead of conflicting', () => {
  const { root, distDir, targetDir } = makeTempDirs();
  try {
    writeFileSync(path.join(distDir, 'doc.md'), 'first version');
    writeFileSync(path.join(distDir, 'package.json'), JSON.stringify({ scripts: {} }));
    applyDist({ distDir, targetDir, ref: 'v1.0.0' });

    // The consumer's package.json becomes malformed, so the next apply writes its
    // files and then throws in the merge step — after the file writes, before the
    // final marker write.
    writeFileSync(path.join(targetDir, 'package.json'), '{ not json');
    writeFileSync(path.join(distDir, 'doc.md'), 'second version');
    assert.throws(() => applyDist({ distDir, targetDir, ref: 'v1.1.0' }));
    assert.equal(readFileSync(path.join(targetDir, 'doc.md'), 'utf8'), 'second version');

    // Once the consumer repairs their package.json, the interrupted run's writes
    // must not read as local edits.
    writeFileSync(path.join(targetDir, 'package.json'), JSON.stringify({ scripts: {} }));
    writeFileSync(path.join(distDir, 'doc.md'), 'third version');
    const plan = applyDist({ distDir, targetDir, ref: 'v1.2.0' });

    assert.deepEqual(plan.conflict, []);
    assert.equal(readFileSync(path.join(targetDir, 'doc.md'), 'utf8'), 'third version');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('applyDist resyncs a stale marker entry when the target file already equals the incoming content', () => {
  const { root, distDir, targetDir } = makeTempDirs();
  try {
    writeFileSync(path.join(distDir, 'doc.md'), 'shipped content');
    applyDist({ distDir, targetDir, ref: 'v1.0.0' });

    // Simulate any historical desync: the marker entry no longer matches the
    // tree, but the tree holds exactly what dist ships (e.g. the consumer copied
    // the shipped file back over a stranded one).
    const markerPath = path.join(targetDir, VERSION_MARKER_FILE);
    const marker = JSON.parse(readFileSync(markerPath, 'utf8'));
    marker.files['doc.md'] = 'f'.repeat(64);
    writeFileSync(markerPath, JSON.stringify(marker));

    const repairPlan = applyDist({ distDir, targetDir, ref: 'v1.0.0' });
    assert.deepEqual(repairPlan.conflict, []);
    assert.deepEqual(repairPlan.toRepair, ['doc.md']);

    // The resynced marker must make the next real update apply normally.
    writeFileSync(path.join(distDir, 'doc.md'), 'newer shipped content');
    const updatePlan = applyDist({ distDir, targetDir, ref: 'v1.1.0' });
    assert.deepEqual(updatePlan.toUpdate, ['doc.md']);
    assert.equal(readFileSync(path.join(targetDir, 'doc.md'), 'utf8'), 'newer shipped content');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('applyDist repairs a target file that is the CRLF variant of the incoming content, even with a stale marker', () => {
  const { root, distDir, targetDir } = makeTempDirs();
  try {
    writeFileSync(path.join(distDir, 'doc.md'), 'line one\nline two\n');
    applyDist({ distDir, targetDir, ref: 'v1.0.0' });

    // The tree turns CRLF (Windows tooling), and the marker entry goes stale —
    // the velato state: content identical to shipped, line endings aside.
    writeFileSync(path.join(targetDir, 'doc.md'), 'line one\r\nline two\r\n');
    const markerPath = path.join(targetDir, VERSION_MARKER_FILE);
    const marker = JSON.parse(readFileSync(markerPath, 'utf8'));
    marker.files['doc.md'] = 'f'.repeat(64);
    writeFileSync(markerPath, JSON.stringify(marker));

    const plan = applyDist({ distDir, targetDir, ref: 'v1.0.0' });

    assert.deepEqual(plan.conflict, []);
    assert.deepEqual(plan.toRepair, ['doc.md']);
    assert.equal(readFileSync(path.join(targetDir, 'doc.md'), 'utf8'), 'line one\nline two\n');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('applyDist updates a target file that is the CRLF variant of what the marker recorded', () => {
  const { root, distDir, targetDir } = makeTempDirs();
  try {
    writeFileSync(path.join(distDir, 'doc.md'), 'old content\n');
    applyDist({ distDir, targetDir, ref: 'v1.0.0' });

    writeFileSync(path.join(targetDir, 'doc.md'), 'old content\r\n');
    writeFileSync(path.join(distDir, 'doc.md'), 'new content\n');
    const plan = applyDist({ distDir, targetDir, ref: 'v1.1.0' });

    assert.deepEqual(plan.conflict, []);
    assert.deepEqual(plan.toUpdate, ['doc.md']);
    assert.equal(readFileSync(path.join(targetDir, 'doc.md'), 'utf8'), 'new content\n');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('applyDist never normalizes binary content — a NUL-bearing file differing in 0x0D is a conflict with no markers or diff', () => {
  const { root, distDir, targetDir } = makeTempDirs();
  try {
    writeFileSync(path.join(distDir, 'asset.bin'), Buffer.from([0x00, 0x61, 0x0d, 0x0a, 0x62]));
    applyDist({ distDir, targetDir, ref: 'v1.0.0' });

    writeFileSync(path.join(targetDir, 'asset.bin'), Buffer.from([0x00, 0x61, 0x0a, 0x62]));
    writeFileSync(path.join(distDir, 'asset.bin'), Buffer.from([0x00, 0x61, 0x0d, 0x0a, 0x63]));
    const plan = applyDist({ distDir, targetDir, ref: 'v1.1.0' });

    assert.deepEqual(plan.conflict, ['asset.bin']);
    assert.equal(plan.conflictReason['asset.bin'], 'binary');
    const sideContent = readFileSync(path.join(targetDir, CONFLICT_DIR, 'asset.bin'), 'utf8');
    assert.match(sideContent, /binary content couldn't be merged/i);
    assert.ok(!sideContent.includes('<<<<<<<'));
    assert.ok(!sideContent.includes('---'));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('applyDist still reports a conflict for a text file edited beyond its line endings', () => {
  const { root, distDir, targetDir } = makeTempDirs();
  try {
    writeFileSync(path.join(distDir, 'doc.md'), 'line one\nline two\n');
    applyDist({ distDir, targetDir, ref: 'v1.0.0' });

    writeFileSync(path.join(targetDir, 'doc.md'), 'line one\r\nline two, but mine\r\n');
    writeFileSync(path.join(distDir, 'doc.md'), 'line one\nline three\n');
    const plan = applyDist({ distDir, targetDir, ref: 'v1.1.0' });

    assert.deepEqual(plan.conflict, ['doc.md']);
    assert.equal(
      readFileSync(path.join(targetDir, 'doc.md'), 'utf8'),
      'line one\r\nline two, but mine\r\n',
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('applyDist reports a written file whose relative import points at a conflicting file', () => {
  const { root, distDir, targetDir } = makeTempDirs();
  try {
    mkdirSync(path.join(distDir, 'lib'), { recursive: true });
    writeFileSync(path.join(distDir, 'lib', 'dep.mjs'), 'export function helper() {}\n');
    writeFileSync(
      path.join(distDir, 'lib', 'entry.mjs'),
      "import { helper } from './dep.mjs';\nhelper();\n",
    );
    applyDist({ distDir, targetDir, ref: 'v1.0.0' });

    // The consumer and upstream both edit the same single line of the dependency — a
    // genuine conflict three-way merge can't resolve, so this stays stale and keeps
    // exercising the broken-import guard.
    writeFileSync(
      path.join(targetDir, 'lib', 'dep.mjs'),
      'export function helper() { /* mine */ }\n',
    );
    writeFileSync(path.join(distDir, 'lib', 'dep.mjs'), 'export function helper(x) {}\n');
    writeFileSync(
      path.join(distDir, 'lib', 'entry.mjs'),
      "import { helper } from './dep.mjs';\nhelper(1);\n",
    );
    const plan = applyDist({ distDir, targetDir, ref: 'v1.1.0' });

    assert.deepEqual(plan.conflict, ['lib/dep.mjs']);
    assert.deepEqual(plan.brokenImports, [
      { importer: 'lib/entry.mjs', dependency: 'lib/dep.mjs' },
    ]);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('applyDist reports no broken imports when a conflicting file is imported by nothing it wrote', () => {
  const { root, distDir, targetDir } = makeTempDirs();
  try {
    writeFileSync(path.join(distDir, 'standalone.mjs'), 'export const x = 1;\n');
    writeFileSync(path.join(distDir, 'other.mjs'), "import { readFileSync } from 'node:fs';\n");
    applyDist({ distDir, targetDir, ref: 'v1.0.0' });

    writeFileSync(path.join(targetDir, 'standalone.mjs'), 'export const x = 2; // mine\n');
    writeFileSync(path.join(distDir, 'standalone.mjs'), 'export const x = 3;\n');
    writeFileSync(
      path.join(distDir, 'other.mjs'),
      "import { readFileSync } from 'node:fs';\nreadFileSync;\n",
    );
    const plan = applyDist({ distDir, targetDir, ref: 'v1.1.0' });

    assert.deepEqual(plan.conflict, ['standalone.mjs']);
    assert.deepEqual(plan.brokenImports, []);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('relativeImportSpecifiers ignores a relative path quoted inside a line comment', () => {
  const source =
    "import { helper } from './dep.mjs';\n" +
    "// differs from './old-behavior.mjs' in one key way\n" +
    'helper();\n';
  assert.deepEqual(relativeImportSpecifiers(source), ['./dep.mjs']);
});

test('relativeImportSpecifiers ignores a relative path quoted inside a block comment', () => {
  const source =
    "/**\n * ported from './legacy.mjs' a while back\n */\n" +
    "import { helper } from './dep.mjs';\n" +
    'helper();\n';
  assert.deepEqual(relativeImportSpecifiers(source), ['./dep.mjs']);
});

test('relativeImportSpecifiers ignores a comment that itself reads like an import statement', () => {
  const source =
    "// see how we export config from './constants.mjs' for details\n" +
    "import { helper } from './dep.mjs';\n" +
    'helper();\n';
  assert.deepEqual(relativeImportSpecifiers(source), ['./dep.mjs']);
});

test('relativeImportSpecifiers ignores a relative path quoted inside a string literal', () => {
  const source =
    'const NOTE = "ported from \'./legacy.mjs\' a while back";\n' +
    "import { helper } from './dep.mjs';\n" +
    'helper();\n';
  assert.deepEqual(relativeImportSpecifiers(source), ['./dep.mjs']);
});

test('relativeImportSpecifiers still finds a multi-line import list', () => {
  const source = "import {\n  helper,\n  other,\n} from './dep.mjs';\nhelper();\n";
  assert.deepEqual(relativeImportSpecifiers(source), ['./dep.mjs']);
});

test('relativeImportSpecifiers still finds a bare side-effect import', () => {
  assert.deepEqual(relativeImportSpecifiers("import './setup.mjs';\n"), ['./setup.mjs']);
});

test('relativeImportSpecifiers still finds a named re-export and export *', () => {
  const source = "export { helper } from './dep.mjs';\nexport * from './other.mjs';\n";
  assert.deepEqual(relativeImportSpecifiers(source), ['./dep.mjs', './other.mjs']);
});

test('applyDist never flags relative imports that resolve outside the dist file set', () => {
  const { root, distDir, targetDir } = makeTempDirs();
  try {
    // entry.mjs imports a consumer-owned path dist does not ship; a sibling dist
    // file conflicts so the guard has a live stale-file list to check against.
    writeFileSync(
      path.join(distDir, 'entry.mjs'),
      "import { local } from './consumer-only.mjs';\n",
    );
    writeFileSync(path.join(distDir, 'sibling.mjs'), 'export const s = 1;\n');
    applyDist({ distDir, targetDir, ref: 'v1.0.0' });

    writeFileSync(path.join(targetDir, 'sibling.mjs'), 'export const s = 2; // mine\n');
    writeFileSync(path.join(distDir, 'sibling.mjs'), 'export const s = 3;\n');
    writeFileSync(
      path.join(distDir, 'entry.mjs'),
      "import { local } from './consumer-only.mjs';\nlocal;\n",
    );
    const plan = applyDist({ distDir, targetDir, ref: 'v1.1.0' });

    assert.deepEqual(plan.conflict, ['sibling.mjs']);
    assert.deepEqual(plan.brokenImports, []);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('applyDist merge preserves a consumer-added script and the consumer dependencies across an update', () => {
  const { root, distDir, targetDir } = makeTempDirs();
  try {
    writeFileSync(
      path.join(distDir, 'package.json'),
      JSON.stringify({
        scripts: { 'seed:index': 'node old.mjs' },
        devDependencies: { eslint: '^10.0.0' },
      }),
    );
    applyDist({ distDir, targetDir, ref: 'v1.0.0' });

    const targetPackageJsonPath = path.join(targetDir, 'package.json');
    const afterFirst = JSON.parse(readFileSync(targetPackageJsonPath, 'utf8'));
    afterFirst.scripts.build = 'webpack';
    afterFirst.dependencies = { react: '^19.0.0' };
    writeFileSync(targetPackageJsonPath, JSON.stringify(afterFirst));

    writeFileSync(
      path.join(distDir, 'package.json'),
      JSON.stringify({
        scripts: { 'seed:index': 'node new.mjs' },
        devDependencies: { eslint: '^10.1.0' },
      }),
    );
    applyDist({ distDir, targetDir, ref: 'v1.1.0' });

    const final = JSON.parse(readFileSync(targetPackageJsonPath, 'utf8'));
    assert.deepEqual(final.scripts, { build: 'webpack', 'seed:index': 'node new.mjs' });
    assert.deepEqual(final.devDependencies, { eslint: '^10.1.0' });
    assert.deepEqual(final.dependencies, { react: '^19.0.0' });
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('applyFromSource builds dist/ from packageRoot at invocation time, with no pre-built dist/ required', () => {
  const root = mkdtempSync(path.join(os.tmpdir(), 'apply-from-source-test-'));
  const packageRoot = path.join(root, 'package');
  const targetDir = path.join(root, 'target');
  mkdirSync(packageRoot, { recursive: true });
  mkdirSync(targetDir, { recursive: true });
  try {
    writeFileSync(path.join(packageRoot, 'CLAUDE.md'), 'tooling doc');
    writeFileSync(
      path.join(packageRoot, 'package.json'),
      JSON.stringify({ scripts: { lint: 'eslint .' } }),
    );
    assert.equal(existsSync(path.join(packageRoot, 'dist')), false);

    const manifest = {
      copy: ['CLAUDE.md'],
      stub: {},
      merge: 'package.json',
      mergeKeys: ['scripts'],
    };

    const plan = applyFromSource({ packageRoot, targetDir, ref: 'v1.0.0', manifest });

    assert.deepEqual(plan.toCreate, ['CLAUDE.md']);
    assert.equal(readFileSync(path.join(targetDir, 'CLAUDE.md'), 'utf8'), 'tooling doc');
    const targetPackageJson = JSON.parse(
      readFileSync(path.join(targetDir, 'package.json'), 'utf8'),
    );
    assert.deepEqual(targetPackageJson.scripts, { lint: 'eslint .' });

    // No dist/ was ever left behind in packageRoot — it only ever existed in a scratch temp dir.
    assert.equal(existsSync(path.join(packageRoot, 'dist')), false);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('applyFromSource works against the real repo tree, exercising the real MANIFEST end to end', () => {
  const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
  const root = mkdtempSync(path.join(os.tmpdir(), 'apply-from-source-real-test-'));
  const targetDir = path.join(root, 'target');
  mkdirSync(targetDir, { recursive: true });
  try {
    const plan = applyFromSource({ packageRoot: repoRoot, targetDir, ref: 'v1.0.0' });

    // Ticket 10: the shipped CLAUDE.md is a config-class stub and seedling's own instructions
    // ship as a separate harness-class rules file — both land in the target on a first apply.
    assert.ok(plan.toCreate.includes('CLAUDE.md'));
    assert.ok(plan.toCreate.includes('.claude/rules/seedling.md'));
    assert.equal(
      readFileSync(path.join(targetDir, '.claude', 'rules', 'seedling.md'), 'utf8'),
      readFileSync(path.join(repoRoot, '.claude', 'rules', 'seedling.md'), 'utf8'),
    );
    assert.equal(plan.mergePackageJson, true);
    assert.equal(existsSync(path.join(targetDir, VERSION_MARKER_FILE)), true);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('applyFromSource never flags a customized quality-gate-steps.mjs as a broken import (ticket 28)', () => {
  const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
  const root = mkdtempSync(path.join(os.tmpdir(), 'apply-from-source-gate-steps-test-'));
  const targetDir = path.join(root, 'target');
  mkdirSync(targetDir, { recursive: true });
  try {
    applyFromSource({ packageRoot: repoRoot, targetDir, ref: 'v1.0.0' });

    // The consumer does exactly what quality-gate-steps.mjs's own header comment invites.
    writeFileSync(
      path.join(targetDir, '.claude', 'hooks', 'lib', 'quality-gate-steps.mjs'),
      "export const GATE_STEPS = [{ name: 'typecheck', command: 'npm run typecheck' }];\n",
    );

    const plan = applyFromSource({ packageRoot: repoRoot, targetDir, ref: 'v1.0.1' });

    // quality-gate-steps.mjs is config-class — the consumer's file, kept exactly as they
    // left it, never a stale source for the broken-import guard.
    assert.ok(plan.kept.includes('.claude/hooks/lib/quality-gate-steps.mjs'));
    assert.deepEqual(plan.brokenImports, []);
    assert.equal(
      readFileSync(
        path.join(targetDir, '.claude', 'hooks', 'lib', 'quality-gate-steps.mjs'),
        'utf8',
      ),
      "export const GATE_STEPS = [{ name: 'typecheck', command: 'npm run typecheck' }];\n",
    );
    assert.equal(
      existsSync(path.join(targetDir, '.claude', 'hooks', 'lib', 'quality-gate-steps.test.mjs')),
      false,
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('applyDist still refreshes ref/appliedAt via one write when nothing was applied', () => {
  const { root, distDir, targetDir } = makeTempDirs();
  try {
    applyDist({ distDir, targetDir, ref: 'v1.0.0' });
    const first = JSON.parse(readFileSync(path.join(targetDir, VERSION_MARKER_FILE), 'utf8'));

    // appliedAt is millisecond-precision — force the clock forward so a genuine refresh is
    // distinguishable from a marker that merely repeats the same timestamp.
    const until = Date.now() + 2;
    while (Date.now() < until) {
      /* busy-wait */
    }

    applyDist({ distDir, targetDir, ref: 'v1.0.1' });
    const second = JSON.parse(readFileSync(path.join(targetDir, VERSION_MARKER_FILE), 'utf8'));

    assert.equal(second.ref, 'v1.0.1');
    assert.notEqual(second.appliedAt, first.appliedAt);
    assert.deepEqual(second.files, {});
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('applyFromSource lands the Skill set at .claude/skills in the target repo, discoverable by Claude Code', () => {
  const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
  const root = mkdtempSync(path.join(os.tmpdir(), 'apply-from-source-skills-test-'));
  const targetDir = path.join(root, 'target');
  mkdirSync(targetDir, { recursive: true });
  try {
    applyFromSource({ packageRoot: repoRoot, targetDir, ref: 'v1.0.0' });

    assert.equal(existsSync(path.join(targetDir, '.claude', 'skills', 'tdd', 'SKILL.md')), true);
    assert.equal(existsSync(path.join(targetDir, '.claude', 'skills', 'LICENSE')), true);
    assert.equal(existsSync(path.join(targetDir, 'skills')), false);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('applyDist throws a clear error when the dist directory does not exist', () => {
  const { root, distDir, targetDir } = makeTempDirs();
  rmSync(distDir, { recursive: true, force: true });
  try {
    assert.throws(() => applyDist({ distDir, targetDir }), /dist directory does not exist/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

// Marks every path in `paths` as harness-class and everything else unclassified, so a
// fixture can exercise the harness-only outcomes (overwrote/collision) without touching
// the real MANIFEST — the same role a hand-made classify() plays for planApply's own tests.
const harnessOnly =
  (...paths) =>
  (filePath) =>
    paths.includes(filePath) ? 'harness' : 'unclassified';

test('planApply routes overwrote and collision statuses to their own plan fields', () => {
  const classify = (p) => ({ a: 'overwrote', b: 'collision' })[p];
  const plan = planApply(['a', 'b'], ['a', 'b'], classify);
  assert.deepEqual(plan.toOverwrite, ['a']);
  assert.deepEqual(plan.collision, ['b']);
  assert.deepEqual(plan.toUpdate, []);
  assert.deepEqual(plan.conflict, []);
});

test('applyDist overwrites a harness file edited locally since its marker entry was recorded, reporting overwrote', () => {
  const { root, distDir, targetDir } = makeTempDirs();
  try {
    writeFileSync(path.join(distDir, 'hook.mjs'), 'first version\n');
    applyDist({ distDir, targetDir, ref: 'v1.0.0', ownershipClassOf: harnessOnly('hook.mjs') });

    writeFileSync(path.join(targetDir, 'hook.mjs'), 'the consumer patched this\n');
    writeFileSync(path.join(distDir, 'hook.mjs'), 'second version\n');
    const plan = applyDist({
      distDir,
      targetDir,
      ref: 'v1.1.0',
      ownershipClassOf: harnessOnly('hook.mjs'),
    });

    assert.deepEqual(plan.toOverwrite, ['hook.mjs']);
    assert.deepEqual(plan.conflict, []);
    assert.equal(readFileSync(path.join(targetDir, 'hook.mjs'), 'utf8'), 'second version\n');

    const marker = JSON.parse(readFileSync(path.join(targetDir, VERSION_MARKER_FILE), 'utf8'));
    const recordedHash = marker.files['hook.mjs'];
    assert.ok(recordedHash);
    assert.equal(
      readFileSync(path.join(targetDir, BASE_STORE_DIR, recordedHash), 'utf8'),
      'second version\n',
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('applyDist leaves a marker-less harness file untouched and reports it as a collision', () => {
  const { root, distDir, targetDir } = makeTempDirs();
  try {
    mkdirSync(path.join(distDir, 'scripts'), { recursive: true });
    writeFileSync(path.join(distDir, 'scripts', 'setup.mjs'), 'incoming seedling script\n');
    mkdirSync(path.join(targetDir, 'scripts'), { recursive: true });
    writeFileSync(path.join(targetDir, 'scripts', 'setup.mjs'), "the consumer's own script\n");

    const plan = applyDist({
      distDir,
      targetDir,
      ref: 'v1.0.0',
      ownershipClassOf: harnessOnly('scripts/setup.mjs'),
    });

    assert.deepEqual(plan.collision, ['scripts/setup.mjs']);
    assert.deepEqual(plan.toCreate, []);
    assert.deepEqual(plan.conflict, []);
    assert.equal(
      readFileSync(path.join(targetDir, 'scripts', 'setup.mjs'), 'utf8'),
      "the consumer's own script\n",
    );
    const marker = JSON.parse(readFileSync(path.join(targetDir, VERSION_MARKER_FILE), 'utf8'));
    assert.equal(marker.files['scripts/setup.mjs'], undefined);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('applyDist reports identical content as repaired, not a collision, even with no marker entry', () => {
  const { root, distDir, targetDir } = makeTempDirs();
  try {
    writeFileSync(path.join(distDir, 'hook.mjs'), 'same on both sides\n');
    // The target already carries this content but was never recorded by apply — the
    // rule this test locks in: identical content is `repaired`, differing marker-less
    // content is a `collision` (the previous test).
    writeFileSync(path.join(targetDir, 'hook.mjs'), 'same on both sides\n');

    const plan = applyDist({
      distDir,
      targetDir,
      ref: 'v1.0.0',
      ownershipClassOf: harnessOnly('hook.mjs'),
    });

    assert.deepEqual(plan.toRepair, ['hook.mjs']);
    assert.deepEqual(plan.collision, []);
    const marker = JSON.parse(readFileSync(path.join(targetDir, VERSION_MARKER_FILE), 'utf8'));
    assert.ok(marker.files['hook.mjs']);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('applyDist updates an unedited harness file exactly as before', () => {
  const { root, distDir, targetDir } = makeTempDirs();
  try {
    writeFileSync(path.join(distDir, 'hook.mjs'), 'first version\n');
    applyDist({ distDir, targetDir, ref: 'v1.0.0', ownershipClassOf: harnessOnly('hook.mjs') });

    writeFileSync(path.join(distDir, 'hook.mjs'), 'second version\n');
    const plan = applyDist({
      distDir,
      targetDir,
      ref: 'v1.1.0',
      ownershipClassOf: harnessOnly('hook.mjs'),
    });

    assert.deepEqual(plan.toUpdate, ['hook.mjs']);
    assert.deepEqual(plan.toOverwrite, []);
    assert.equal(readFileSync(path.join(targetDir, 'hook.mjs'), 'utf8'), 'second version\n');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('applyDist never routes a harness path to conflict or toMerge — the outcome set is exactly created/updated/repaired/overwrote/collision', () => {
  const { root, distDir, targetDir } = makeTempDirs();
  try {
    const harnessPaths = ['created.mjs', 'updated.mjs', 'repaired.mjs', 'overwrote.mjs'];
    for (const p of harnessPaths.filter((p) => p !== 'created.mjs')) {
      writeFileSync(path.join(distDir, p), 'v1\n');
    }
    applyDist({
      distDir,
      targetDir,
      ref: 'v1.0.0',
      ownershipClassOf: harnessOnly(...harnessPaths),
    });

    writeFileSync(path.join(distDir, 'created.mjs'), 'v1\n');
    writeFileSync(path.join(distDir, 'updated.mjs'), 'v2\n');
    // repaired.mjs: incoming changes to v2, and the target already carries v2 too —
    // matches incoming despite the marker still recording v1, hence `repaired` rather
    // than `updated` (which would rewrite an already-correct file for no reason).
    writeFileSync(path.join(distDir, 'repaired.mjs'), 'v2\n');
    writeFileSync(path.join(targetDir, 'repaired.mjs'), 'v2\n');
    writeFileSync(path.join(targetDir, 'overwrote.mjs'), 'consumer edit\n');
    writeFileSync(path.join(distDir, 'overwrote.mjs'), 'v2\n');
    // collision.mjs: present in the target from outside apply, never created by it.
    writeFileSync(path.join(distDir, 'collision.mjs'), 'incoming\n');
    writeFileSync(path.join(targetDir, 'collision.mjs'), 'consumer file, same name\n');

    const plan = applyDist({
      distDir,
      targetDir,
      ref: 'v1.1.0',
      ownershipClassOf: harnessOnly(...harnessPaths, 'collision.mjs'),
    });

    assert.deepEqual(plan.toCreate.sort(), ['created.mjs']);
    assert.deepEqual(plan.toUpdate, ['updated.mjs']);
    assert.deepEqual(plan.toRepair, ['repaired.mjs']);
    assert.deepEqual(plan.toOverwrite, ['overwrote.mjs']);
    assert.deepEqual(plan.collision, ['collision.mjs']);
    assert.deepEqual(plan.conflict, []);
    assert.deepEqual(plan.toMerge, []);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('applyDist with dryRun reports overwrote and collision without writing, recording a marker, or a base blob', () => {
  const { root, distDir, targetDir } = makeTempDirs();
  try {
    writeFileSync(path.join(distDir, 'hook.mjs'), 'first version\n');
    applyDist({ distDir, targetDir, ref: 'v1.0.0', ownershipClassOf: harnessOnly('hook.mjs') });

    writeFileSync(path.join(targetDir, 'hook.mjs'), 'the consumer patched this\n');
    writeFileSync(path.join(distDir, 'hook.mjs'), 'second version\n');
    writeFileSync(path.join(distDir, 'unrecorded.mjs'), 'incoming\n');
    writeFileSync(path.join(targetDir, 'unrecorded.mjs'), 'consumer file, same name\n');

    const beforeMarker = readFileSync(path.join(targetDir, VERSION_MARKER_FILE), 'utf8');
    const beforeBaseBlobs = readdirSync(path.join(targetDir, BASE_STORE_DIR)).sort();

    const plan = applyDist({
      distDir,
      targetDir,
      ref: 'v1.1.0',
      dryRun: true,
      ownershipClassOf: harnessOnly('hook.mjs', 'unrecorded.mjs'),
    });

    assert.deepEqual(plan.toOverwrite, ['hook.mjs']);
    assert.deepEqual(plan.collision, ['unrecorded.mjs']);
    assert.equal(
      readFileSync(path.join(targetDir, 'hook.mjs'), 'utf8'),
      'the consumer patched this\n',
    );
    assert.equal(
      readFileSync(path.join(targetDir, 'unrecorded.mjs'), 'utf8'),
      'consumer file, same name\n',
    );
    assert.equal(readFileSync(path.join(targetDir, VERSION_MARKER_FILE), 'utf8'), beforeMarker);
    assert.deepEqual(readdirSync(path.join(targetDir, BASE_STORE_DIR)).sort(), beforeBaseBlobs);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

// Retirement (removed/orphaned): a `harness`-class path recorded in the marker that a later
// dist no longer ships at all — distinct from every outcome above, which only ever concerns
// a path dist still ships. Each fixture applies once to record the path's class in the
// marker, then applies again against a dist that no longer includes it.
test('applyDist deletes a retired harness path matching its marker hash, reporting it removed and dropping its marker entry', () => {
  const { root, distDir, targetDir } = makeTempDirs();
  try {
    writeFileSync(path.join(distDir, 'old-hook.mjs'), 'unedited content\n');
    applyDist({ distDir, targetDir, ref: 'v1.0.0', ownershipClassOf: harnessOnly('old-hook.mjs') });

    rmSync(path.join(distDir, 'old-hook.mjs'));
    const plan = applyDist({ distDir, targetDir, ref: 'v1.1.0', ownershipClassOf: harnessOnly() });

    assert.deepEqual(plan.removed, ['old-hook.mjs']);
    assert.deepEqual(plan.orphaned, []);
    assert.equal(existsSync(path.join(targetDir, 'old-hook.mjs')), false);
    const marker = JSON.parse(readFileSync(path.join(targetDir, VERSION_MARKER_FILE), 'utf8'));
    assert.equal(marker.files['old-hook.mjs'], undefined);
    assert.equal(marker.classes['old-hook.mjs'], undefined);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('applyDist leaves an edited retired harness doc byte-identical, reporting it orphaned with the mirrored Project doc path', () => {
  const { root, distDir, targetDir } = makeTempDirs();
  try {
    mkdirSync(path.join(distDir, '.seed', 'agents', 'docs'), { recursive: true });
    writeFileSync(path.join(distDir, '.seed', 'agents', 'docs', 'writing.md'), 'first version\n');
    applyDist({
      distDir,
      targetDir,
      ref: 'v1.0.0',
      ownershipClassOf: harnessOnly('.seed/agents/docs/writing.md'),
    });

    writeFileSync(
      path.join(targetDir, '.seed', 'agents', 'docs', 'writing.md'),
      "the consumer's own addition\n",
    );
    rmSync(path.join(distDir, '.seed'), { recursive: true, force: true });

    const plan = applyDist({ distDir, targetDir, ref: 'v1.1.0', ownershipClassOf: harnessOnly() });

    assert.deepEqual(plan.orphaned, ['.seed/agents/docs/writing.md']);
    assert.deepEqual(plan.removed, []);
    assert.equal(
      plan.orphanedMessage['.seed/agents/docs/writing.md'],
      'move your edit to the mirrored Project doc: docs/agents/writing.md',
    );
    assert.equal(
      readFileSync(path.join(targetDir, '.seed', 'agents', 'docs', 'writing.md'), 'utf8'),
      "the consumer's own addition\n",
    );
    const marker = JSON.parse(readFileSync(path.join(targetDir, VERSION_MARKER_FILE), 'utf8'));
    assert.ok(marker.files['.seed/agents/docs/writing.md']);
    assert.equal(marker.classes['.seed/agents/docs/writing.md'], 'harness');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('applyDist tells an orphaned doc already sitting at the Project doc path to keep only its own additions', () => {
  const { root, distDir, targetDir } = makeTempDirs();
  try {
    mkdirSync(path.join(distDir, 'docs', 'agents'), { recursive: true });
    writeFileSync(path.join(distDir, 'docs', 'agents', 'writing.md'), 'first version\n');
    applyDist({
      distDir,
      targetDir,
      ref: 'v1.0.0',
      ownershipClassOf: harnessOnly('docs/agents/writing.md'),
    });

    writeFileSync(
      path.join(targetDir, 'docs', 'agents', 'writing.md'),
      "first version\nthe consumer's own addition\n",
    );
    rmSync(path.join(distDir, 'docs'), { recursive: true, force: true });

    const plan = applyDist({ distDir, targetDir, ref: 'v1.1.0', ownershipClassOf: harnessOnly() });

    assert.deepEqual(plan.orphaned, ['docs/agents/writing.md']);
    assert.equal(
      plan.orphanedMessage['docs/agents/writing.md'],
      "this path is now your Project doc: keep only your own additions here; seedling's text lives at .seed/agents/docs/writing.md",
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('applyDist names the config-class seam for a retired, edited harness script (not a doc)', () => {
  const { root, distDir, targetDir } = makeTempDirs();
  try {
    mkdirSync(path.join(distDir, 'scripts'), { recursive: true });
    writeFileSync(path.join(distDir, 'scripts', 'old-setup.mjs'), 'first version\n');
    applyDist({
      distDir,
      targetDir,
      ref: 'v1.0.0',
      ownershipClassOf: harnessOnly('scripts/old-setup.mjs'),
    });

    writeFileSync(path.join(targetDir, 'scripts', 'old-setup.mjs'), 'the consumer patched this\n');
    rmSync(path.join(distDir, 'scripts', 'old-setup.mjs'));

    const plan = applyDist({ distDir, targetDir, ref: 'v1.1.0', ownershipClassOf: harnessOnly() });

    assert.deepEqual(plan.orphaned, ['scripts/old-setup.mjs']);
    assert.match(plan.orphanedMessage['scripts/old-setup.mjs'], /config-class seam/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('applyDist drops a retired harness path missing from the tree silently, with no report line', () => {
  const { root, distDir, targetDir } = makeTempDirs();
  try {
    writeFileSync(path.join(distDir, 'gone.mjs'), 'content\n');
    applyDist({ distDir, targetDir, ref: 'v1.0.0', ownershipClassOf: harnessOnly('gone.mjs') });

    rmSync(path.join(targetDir, 'gone.mjs'));
    rmSync(path.join(distDir, 'gone.mjs'));

    const plan = applyDist({ distDir, targetDir, ref: 'v1.1.0', ownershipClassOf: harnessOnly() });

    assert.deepEqual(plan.removed, []);
    assert.deepEqual(plan.orphaned, []);
    const marker = JSON.parse(readFileSync(path.join(targetDir, VERSION_MARKER_FILE), 'utf8'));
    assert.equal(marker.files['gone.mjs'], undefined);
    assert.equal(marker.classes['gone.mjs'], undefined);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('applyDist leaves a retired config-class path and a retired merge-class path untouched and unreported', () => {
  const { root, distDir, targetDir } = makeTempDirs();
  try {
    writeFileSync(path.join(distDir, 'eslint.config.js'), 'config content\n');
    writeFileSync(path.join(distDir, 'doc.md'), 'merge content\n');
    const ownershipClassOf = (filePath) =>
      ({ 'eslint.config.js': 'config', 'doc.md': 'merge' })[filePath];
    applyDist({ distDir, targetDir, ref: 'v1.0.0', ownershipClassOf });

    writeFileSync(path.join(targetDir, 'eslint.config.js'), "the consumer's own config\n");
    writeFileSync(path.join(targetDir, 'doc.md'), 'consumer edit\n');
    rmSync(path.join(distDir, 'eslint.config.js'));
    rmSync(path.join(distDir, 'doc.md'));

    const plan = applyDist({
      distDir,
      targetDir,
      ref: 'v1.1.0',
      ownershipClassOf: () => 'unclassified',
    });

    assert.deepEqual(plan.removed, []);
    assert.deepEqual(plan.orphaned, []);
    assert.equal(
      readFileSync(path.join(targetDir, 'eslint.config.js'), 'utf8'),
      "the consumer's own config\n",
    );
    assert.equal(readFileSync(path.join(targetDir, 'doc.md'), 'utf8'), 'consumer edit\n');
    const marker = JSON.parse(readFileSync(path.join(targetDir, VERSION_MARKER_FILE), 'utf8'));
    assert.ok(marker.files['eslint.config.js']);
    assert.ok(marker.files['doc.md']);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

// A marker written before `classes` existed (every real consumer's, pre consumer-ownership/01)
// has `files` but no entry for a retired path in `classes` at all -- retirement then has to
// fall back to the incoming manifest's own `retired` map (dist-manifest.mjs's `RETIRED`) to
// learn what class the path used to be, or these paths silently strand forever.
test('applyDist resolves a legacy-marker retired path (no classes entry) via the manifest retired map, reporting removed on a hash match', () => {
  const { root, distDir, targetDir } = makeTempDirs();
  try {
    writeFileSync(path.join(distDir, 'old-doc.md'), 'unedited content\n');
    applyDist({ distDir, targetDir, ref: 'v1.0.0', ownershipClassOf: harnessOnly('old-doc.md') });

    // Simulate a pre-classes marker: drop the classes entry the prior apply just recorded,
    // the same shape every real consumer's marker has today.
    const markerPath = path.join(targetDir, '.seedling', 'version');
    const preClasses = JSON.parse(readFileSync(markerPath, 'utf8'));
    delete preClasses.classes;
    writeFileSync(markerPath, JSON.stringify(preClasses, null, 2) + '\n');

    rmSync(path.join(distDir, 'old-doc.md'));
    const plan = applyDist({
      distDir,
      targetDir,
      ref: 'v1.1.0',
      ownershipClassOf: harnessOnly(),
      retired: { 'old-doc.md': 'harness' },
    });

    assert.deepEqual(plan.removed, ['old-doc.md']);
    assert.deepEqual(plan.orphaned, []);
    assert.equal(existsSync(path.join(targetDir, 'old-doc.md')), false);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('applyDist resolves a legacy-marker retired path via the manifest retired map, reporting orphaned when edited', () => {
  const { root, distDir, targetDir } = makeTempDirs();
  try {
    writeFileSync(path.join(distDir, 'old-doc.md'), 'first version\n');
    applyDist({ distDir, targetDir, ref: 'v1.0.0', ownershipClassOf: harnessOnly('old-doc.md') });

    const markerPath = path.join(targetDir, '.seedling', 'version');
    const preClasses = JSON.parse(readFileSync(markerPath, 'utf8'));
    delete preClasses.classes;
    writeFileSync(markerPath, JSON.stringify(preClasses, null, 2) + '\n');

    writeFileSync(path.join(targetDir, 'old-doc.md'), "the consumer's own addition\n");
    rmSync(path.join(distDir, 'old-doc.md'));

    const plan = applyDist({
      distDir,
      targetDir,
      ref: 'v1.1.0',
      ownershipClassOf: harnessOnly(),
      retired: { 'old-doc.md': 'harness' },
    });

    assert.deepEqual(plan.orphaned, ['old-doc.md']);
    assert.deepEqual(plan.removed, []);
    assert.equal(
      readFileSync(path.join(targetDir, 'old-doc.md'), 'utf8'),
      "the consumer's own addition\n",
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('applyDist leaves a legacy-marker retired path alone when it is not in the manifest retired map either', () => {
  const { root, distDir, targetDir } = makeTempDirs();
  try {
    writeFileSync(path.join(distDir, 'old-doc.md'), 'unedited content\n');
    applyDist({ distDir, targetDir, ref: 'v1.0.0', ownershipClassOf: harnessOnly('old-doc.md') });

    const markerPath = path.join(targetDir, '.seedling', 'version');
    const preClasses = JSON.parse(readFileSync(markerPath, 'utf8'));
    delete preClasses.classes;
    writeFileSync(markerPath, JSON.stringify(preClasses, null, 2) + '\n');

    rmSync(path.join(distDir, 'old-doc.md'));
    const plan = applyDist({
      distDir,
      targetDir,
      ref: 'v1.1.0',
      ownershipClassOf: harnessOnly(),
      retired: {},
    });

    assert.deepEqual(plan.removed, []);
    assert.deepEqual(plan.orphaned, []);
    assert.equal(existsSync(path.join(targetDir, 'old-doc.md')), true);
    const marker = JSON.parse(readFileSync(markerPath, 'utf8'));
    assert.ok(marker.files['old-doc.md']);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('applyDist with forcePaths naming an orphaned path deletes it and drops its marker entry', () => {
  const { root, distDir, targetDir } = makeTempDirs();
  try {
    writeFileSync(path.join(distDir, 'old-hook.mjs'), 'first version\n');
    applyDist({ distDir, targetDir, ref: 'v1.0.0', ownershipClassOf: harnessOnly('old-hook.mjs') });

    writeFileSync(path.join(targetDir, 'old-hook.mjs'), 'the consumer patched this\n');
    rmSync(path.join(distDir, 'old-hook.mjs'));

    const plan = applyDist({
      distDir,
      targetDir,
      ref: 'v1.1.0',
      ownershipClassOf: harnessOnly(),
      forcePaths: ['old-hook.mjs'],
    });

    assert.deepEqual(plan.removed, ['old-hook.mjs']);
    assert.deepEqual(plan.orphaned, []);
    assert.equal(existsSync(path.join(targetDir, 'old-hook.mjs')), false);
    const marker = JSON.parse(readFileSync(path.join(targetDir, VERSION_MARKER_FILE), 'utf8'));
    assert.equal(marker.files['old-hook.mjs'], undefined);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('applyDist with dryRun lists removed and orphaned retirement outcomes without touching the tree or the marker', () => {
  const { root, distDir, targetDir } = makeTempDirs();
  try {
    writeFileSync(path.join(distDir, 'clean.mjs'), 'unedited\n');
    writeFileSync(path.join(distDir, 'edited.mjs'), 'first version\n');
    applyDist({
      distDir,
      targetDir,
      ref: 'v1.0.0',
      ownershipClassOf: harnessOnly('clean.mjs', 'edited.mjs'),
    });

    writeFileSync(path.join(targetDir, 'edited.mjs'), 'the consumer patched this\n');
    rmSync(path.join(distDir, 'clean.mjs'));
    rmSync(path.join(distDir, 'edited.mjs'));

    const beforeMarker = readFileSync(path.join(targetDir, VERSION_MARKER_FILE), 'utf8');

    const plan = applyDist({
      distDir,
      targetDir,
      ref: 'v1.1.0',
      dryRun: true,
      ownershipClassOf: harnessOnly(),
    });

    assert.deepEqual(plan.removed, ['clean.mjs']);
    assert.deepEqual(plan.orphaned, ['edited.mjs']);
    assert.equal(existsSync(path.join(targetDir, 'clean.mjs')), true);
    assert.equal(existsSync(path.join(targetDir, 'edited.mjs')), true);
    assert.equal(readFileSync(path.join(targetDir, VERSION_MARKER_FILE), 'utf8'), beforeMarker);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('applyDist flags a written file that imports an orphaned retired path as a broken import', () => {
  const { root, distDir, targetDir } = makeTempDirs();
  try {
    mkdirSync(path.join(distDir, 'lib'), { recursive: true });
    writeFileSync(path.join(distDir, 'lib', 'dep.mjs'), 'export const x = 1;\n');
    writeFileSync(path.join(distDir, 'lib', 'entry.mjs'), "import { x } from './dep.mjs';\nx;\n");
    applyDist({
      distDir,
      targetDir,
      ref: 'v1.0.0',
      ownershipClassOf: harnessOnly('lib/dep.mjs', 'lib/entry.mjs'),
    });

    writeFileSync(path.join(targetDir, 'lib', 'dep.mjs'), 'export const x = 2; // consumer edit\n');
    rmSync(path.join(distDir, 'lib', 'dep.mjs'));
    // entry.mjs is still shipped, unchanged, so it's rewritten (a no-op write) this run —
    // still counted as written for the guard, exactly like the collision counterpart above.
    writeFileSync(
      path.join(distDir, 'lib', 'entry.mjs'),
      "import { x } from './dep.mjs';\nx; // v2\n",
    );

    const plan = applyDist({
      distDir,
      targetDir,
      ref: 'v1.1.0',
      ownershipClassOf: harnessOnly('lib/entry.mjs'),
    });

    assert.deepEqual(plan.orphaned, ['lib/dep.mjs']);
    assert.deepEqual(plan.brokenImports, [
      { importer: 'lib/entry.mjs', dependency: 'lib/dep.mjs' },
    ]);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('applyDist flags a written file that imports a collision path as a broken import', () => {
  const { root, distDir, targetDir } = makeTempDirs();
  try {
    mkdirSync(path.join(distDir, 'lib'), { recursive: true });
    writeFileSync(path.join(distDir, 'lib', 'dep.mjs'), 'export const x = 1;\n');
    writeFileSync(path.join(distDir, 'lib', 'entry.mjs'), "import { x } from './dep.mjs';\nx;\n");
    // dep.mjs is present in the target already, outside apply's knowledge — a collision
    // from the very first run, since it's never gone through applyDist before.
    mkdirSync(path.join(targetDir, 'lib'), { recursive: true });
    writeFileSync(path.join(targetDir, 'lib', 'dep.mjs'), 'export const x = 2; // consumer file\n');

    const plan = applyDist({
      distDir,
      targetDir,
      ref: 'v1.0.0',
      ownershipClassOf: harnessOnly('lib/dep.mjs', 'lib/entry.mjs'),
    });

    assert.deepEqual(plan.collision, ['lib/dep.mjs']);
    assert.deepEqual(plan.brokenImports, [
      { importer: 'lib/entry.mjs', dependency: 'lib/dep.mjs' },
    ]);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

// The config counterpart to harnessOnly above — everything named is config-class,
// everything else unclassified, so a fixture can exercise kept/created/default-changed
// without touching the real MANIFEST.
const configOnly =
  (...paths) =>
  (filePath) =>
    paths.includes(filePath) ? 'config' : 'unclassified';

test('planApply routes a kept status to its own plan field', () => {
  const classify = (p) => ({ a: 'kept' })[p];
  const plan = planApply(['a'], ['a'], classify);
  assert.deepEqual(plan.kept, ['a']);
  assert.deepEqual(plan.toUpdate, []);
});

test('applyDist creates an absent config file, recording the shipped content as the marker hash and base blob', () => {
  const { root, distDir, targetDir } = makeTempDirs();
  try {
    writeFileSync(path.join(distDir, 'eslint.config.js'), 'module.exports = {};\n');

    const plan = applyDist({
      distDir,
      targetDir,
      ref: 'v1.0.0',
      ownershipClassOf: configOnly('eslint.config.js'),
    });

    assert.deepEqual(plan.toCreate, ['eslint.config.js']);
    assert.deepEqual(plan.kept, []);
    assert.equal(
      readFileSync(path.join(targetDir, 'eslint.config.js'), 'utf8'),
      'module.exports = {};\n',
    );

    const marker = JSON.parse(readFileSync(path.join(targetDir, VERSION_MARKER_FILE), 'utf8'));
    const recordedHash = marker.files['eslint.config.js'];
    assert.ok(recordedHash);
    assert.equal(
      readFileSync(path.join(targetDir, BASE_STORE_DIR, recordedHash), 'utf8'),
      'module.exports = {};\n',
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('applyDist never writes a present config file, whatever its content, and reports it kept', () => {
  const { root, distDir, targetDir } = makeTempDirs();
  try {
    writeFileSync(path.join(distDir, 'eslint.config.js'), 'module.exports = { incoming: true };\n');
    writeFileSync(path.join(targetDir, 'eslint.config.js'), "the consumer's own config\n");

    const plan = applyDist({
      distDir,
      targetDir,
      ref: 'v1.0.0',
      ownershipClassOf: configOnly('eslint.config.js'),
    });

    assert.deepEqual(plan.kept, ['eslint.config.js']);
    assert.deepEqual(plan.toCreate, []);
    assert.deepEqual(plan.toUpdate, []);
    assert.deepEqual(plan.conflict, []);
    assert.deepEqual(plan.collision, []);
    assert.deepEqual(plan.toMerge, []);
    assert.equal(
      readFileSync(path.join(targetDir, 'eslint.config.js'), 'utf8'),
      "the consumer's own config\n",
    );
    const marker = JSON.parse(readFileSync(path.join(targetDir, VERSION_MARKER_FILE), 'utf8'));
    assert.equal(marker.files['eslint.config.js'], undefined);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('applyDist hints at "seedling migrate claude-md" when the target CLAUDE.md still carries seedling\'s legacy section headings', () => {
  const { root, distDir, targetDir } = makeTempDirs();
  try {
    writeFileSync(distDir + '/CLAUDE.md', 'a stub\n');
    writeFileSync(
      targetDir + '/CLAUDE.md',
      '## Agent skills\n\n### Findings during implementation\n\n## Code quality gates\n',
    );

    const plan = applyDist({
      distDir,
      targetDir,
      ref: 'v1.0.0',
      ownershipClassOf: configOnly('CLAUDE.md'),
    });

    assert.deepEqual(plan.kept, ['CLAUDE.md']);
    assert.equal(plan.hints.length, 1);
    assert.match(plan.hints[0], /seedling migrate claude-md/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("applyDist prints no hint for a target CLAUDE.md that is the consumer's own content or the new stub", () => {
  const { root, distDir, targetDir } = makeTempDirs();
  try {
    writeFileSync(
      distDir + '/CLAUDE.md',
      "Add this project's own instructions here — seedling never writes to this file after it first creates it.\n",
    );
    writeFileSync(
      targetDir + '/CLAUDE.md',
      'Our own project instructions, nothing to do with seedling.\n',
    );

    const plan = applyDist({
      distDir,
      targetDir,
      ref: 'v1.0.0',
      ownershipClassOf: configOnly('CLAUDE.md'),
    });

    assert.deepEqual(plan.kept, ['CLAUDE.md']);
    assert.deepEqual(plan.hints, []);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('applyDist never writes CLAUDE.md even when it hints at the legacy-heading case', () => {
  const { root, distDir, targetDir } = makeTempDirs();
  try {
    const legacyContent =
      '## Agent skills\n\n### Findings during implementation\n\n## Code quality gates\n';
    writeFileSync(distDir + '/CLAUDE.md', 'a stub\n');
    writeFileSync(targetDir + '/CLAUDE.md', legacyContent);

    applyDist({
      distDir,
      targetDir,
      ref: 'v1.0.0',
      ownershipClassOf: configOnly('CLAUDE.md'),
    });

    assert.equal(readFileSync(targetDir + '/CLAUDE.md', 'utf8'), legacyContent);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('applyDist with dryRun reports a present config file as kept without writing or recording', () => {
  const { root, distDir, targetDir } = makeTempDirs();
  try {
    writeFileSync(path.join(distDir, 'eslint.config.js'), 'incoming\n');
    writeFileSync(path.join(targetDir, 'eslint.config.js'), 'consumer config\n');

    const plan = applyDist({
      distDir,
      targetDir,
      ref: 'v1.0.0',
      dryRun: true,
      ownershipClassOf: configOnly('eslint.config.js'),
    });

    assert.deepEqual(plan.kept, ['eslint.config.js']);
    assert.equal(
      readFileSync(path.join(targetDir, 'eslint.config.js'), 'utf8'),
      'consumer config\n',
    );
    assert.equal(existsSync(path.join(targetDir, VERSION_MARKER_FILE)), false);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('applyDist reports default-changed once the shipped default diverges from the hash recorded at creation, and keeps reporting it on later applies until the record moves', () => {
  const { root, distDir, targetDir } = makeTempDirs();
  try {
    writeFileSync(path.join(distDir, '.nvmrc'), '20\n');
    applyDist({ distDir, targetDir, ref: 'v1.0.0', ownershipClassOf: configOnly('.nvmrc') });

    // The consumer never touches their copy; seedling's shipped default moves.
    writeFileSync(path.join(distDir, '.nvmrc'), '22\n');
    const secondPlan = applyDist({
      distDir,
      targetDir,
      ref: 'v1.1.0',
      ownershipClassOf: configOnly('.nvmrc'),
    });

    assert.deepEqual(secondPlan.kept, ['.nvmrc']);
    assert.deepEqual(secondPlan.defaultChanged, ['.nvmrc']);
    assert.equal(readFileSync(path.join(targetDir, '.nvmrc'), 'utf8'), '20\n');

    // Same still-unresolved shipped default, another release: still reported.
    const thirdPlan = applyDist({
      distDir,
      targetDir,
      ref: 'v1.2.0',
      ownershipClassOf: configOnly('.nvmrc'),
    });
    assert.deepEqual(thirdPlan.defaultChanged, ['.nvmrc']);
    assert.equal(readFileSync(path.join(targetDir, '.nvmrc'), 'utf8'), '20\n');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('applyDist reports no default-changed line while the shipped default still matches the hash recorded at creation', () => {
  const { root, distDir, targetDir } = makeTempDirs();
  try {
    writeFileSync(path.join(distDir, '.nvmrc'), '20\n');
    applyDist({ distDir, targetDir, ref: 'v1.0.0', ownershipClassOf: configOnly('.nvmrc') });

    const plan = applyDist({
      distDir,
      targetDir,
      ref: 'v1.1.0',
      ownershipClassOf: configOnly('.nvmrc'),
    });

    assert.deepEqual(plan.kept, ['.nvmrc']);
    assert.deepEqual(plan.defaultChanged, []);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('applyDist reports a marker-less legacy config file as kept, with no default-changed line and nothing recorded for it', () => {
  const { root, distDir, targetDir } = makeTempDirs();
  try {
    writeFileSync(path.join(distDir, 'CONTEXT.md'), '# shipped default\n');
    // Predates the marker entirely — a hand-written file, or one that existed before this
    // feature shipped. Differs from the shipped default, but that's not this test's point:
    // a marker-less config path is `kept` whatever it contains, matching or not.
    writeFileSync(path.join(targetDir, 'CONTEXT.md'), "# the project's own hand-written notes\n");

    const plan = applyDist({
      distDir,
      targetDir,
      ref: 'v1.0.0',
      ownershipClassOf: configOnly('CONTEXT.md'),
    });

    assert.deepEqual(plan.kept, ['CONTEXT.md']);
    assert.deepEqual(plan.defaultChanged, []);
    assert.equal(
      readFileSync(path.join(targetDir, 'CONTEXT.md'), 'utf8'),
      "# the project's own hand-written notes\n",
    );
    const marker = JSON.parse(readFileSync(path.join(targetDir, VERSION_MARKER_FILE), 'utf8'));
    assert.equal(marker.files['CONTEXT.md'], undefined);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('applyDist never routes a config path to update/overwrite/merge/conflict/collision — the outcome set is exactly created/kept', () => {
  const { root, distDir, targetDir } = makeTempDirs();
  try {
    const configPaths = ['created.mjs', 'kept.mjs', 'changed-default.mjs'];
    writeFileSync(path.join(distDir, 'kept.mjs'), 'v1\n');
    writeFileSync(path.join(distDir, 'changed-default.mjs'), 'v1\n');
    applyDist({
      distDir,
      targetDir,
      ref: 'v1.0.0',
      ownershipClassOf: configOnly(...configPaths),
    });

    writeFileSync(path.join(distDir, 'created.mjs'), 'v1\n');
    writeFileSync(path.join(targetDir, 'kept.mjs'), 'consumer edit\n');
    writeFileSync(path.join(distDir, 'changed-default.mjs'), 'v2\n');

    const plan = applyDist({
      distDir,
      targetDir,
      ref: 'v1.1.0',
      ownershipClassOf: configOnly(...configPaths),
    });

    assert.deepEqual(plan.toCreate, ['created.mjs']);
    assert.deepEqual(plan.kept.sort(), ['changed-default.mjs', 'kept.mjs']);
    assert.deepEqual(plan.defaultChanged, ['changed-default.mjs']);
    assert.deepEqual(plan.toUpdate, []);
    assert.deepEqual(plan.toOverwrite, []);
    assert.deepEqual(plan.toMerge, []);
    assert.deepEqual(plan.conflict, []);
    assert.deepEqual(plan.collision, []);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('applyFromSource threads a caller-supplied manifest into ownership classification', () => {
  const root = mkdtempSync(path.join(os.tmpdir(), 'apply-from-source-manifest-classify-test-'));
  const packageRoot = path.join(root, 'package');
  const targetDir = path.join(root, 'target');
  mkdirSync(packageRoot, { recursive: true });
  mkdirSync(targetDir, { recursive: true });
  try {
    writeFileSync(path.join(packageRoot, 'hook.mjs'), 'first version\n');
    writeFileSync(path.join(packageRoot, 'package.json'), JSON.stringify({ scripts: {} }));
    const manifest = {
      copy: ['hook.mjs'],
      stub: {},
      merge: 'package.json',
      mergeKeys: ['scripts'],
      classes: { harness: ['hook.mjs'], config: [], merge: [], package: ['package.json'] },
    };

    applyFromSource({ packageRoot, targetDir, ref: 'v1.0.0', manifest });

    writeFileSync(path.join(targetDir, 'hook.mjs'), 'the consumer patched this\n');
    writeFileSync(path.join(packageRoot, 'hook.mjs'), 'second version\n');
    const plan = applyFromSource({ packageRoot, targetDir, ref: 'v1.1.0', manifest });

    assert.deepEqual(plan.toOverwrite, ['hook.mjs']);
    assert.equal(readFileSync(path.join(targetDir, 'hook.mjs'), 'utf8'), 'second version\n');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('applyFromSource against the real repo tree reports only updated/repaired on a second, unmodified apply', () => {
  const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
  const root = mkdtempSync(path.join(os.tmpdir(), 'apply-from-source-second-run-test-'));
  const targetDir = path.join(root, 'target');
  mkdirSync(targetDir, { recursive: true });
  try {
    const firstPlan = applyFromSource({ packageRoot: repoRoot, targetDir, ref: 'v1.0.0' });
    assert.ok(firstPlan.toCreate.length > 0);
    // The former-stub config content (ticket 03) lands byte-identical to the manifest's
    // own literal on first apply — same content memory-state-stub-parity.test.mjs checks
    // against dist-manifest.mjs's formatStateFile output.
    assert.equal(
      readFileSync(path.join(targetDir, '.seed', 'memory', 'state.json'), 'utf8'),
      MANIFEST.stub['.seed/memory/state.json'],
    );

    const secondPlan = applyFromSource({ packageRoot: repoRoot, targetDir, ref: 'v1.0.0' });

    assert.deepEqual(secondPlan.toCreate, []);
    assert.deepEqual(secondPlan.toOverwrite, []);
    assert.deepEqual(secondPlan.collision, []);
    assert.deepEqual(secondPlan.conflict, []);
    assert.deepEqual(secondPlan.toMerge, []);
    assert.deepEqual(secondPlan.defaultChanged, []);
    assert.ok(secondPlan.toUpdate.length + secondPlan.toRepair.length > 0);
    // The memory state marker and the tracker UI's data.json are config-class: once
    // present, a default (non-dry-run) apply reports them only via `kept`, never as
    // drift — this is what removes them from the report entirely on an everyday run.
    assert.ok(secondPlan.kept.includes('.seed/memory/state.json'));
    assert.ok(secondPlan.kept.includes('.seed/ui/public/data.json'));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('withBuiltDist builds dist into a scratch temp dir, hands it to the callback, and deletes it afterward', () => {
  const root = mkdtempSync(path.join(os.tmpdir(), 'with-built-dist-test-'));
  const packageRoot = path.join(root, 'package');
  mkdirSync(packageRoot, { recursive: true });
  try {
    writeFileSync(path.join(packageRoot, 'CLAUDE.md'), 'tooling doc');
    writeFileSync(path.join(packageRoot, 'package.json'), JSON.stringify({ scripts: {} }));

    const manifest = { copy: ['CLAUDE.md'], stub: {}, merge: 'package.json', mergeKeys: [] };
    let seenDistDir;
    const result = withBuiltDist({ packageRoot, manifest }, (distDir) => {
      seenDistDir = distDir;
      assert.equal(readFileSync(path.join(distDir, 'CLAUDE.md'), 'utf8'), 'tooling doc');
      return 'callback result';
    });

    assert.equal(result, 'callback result');
    assert.equal(existsSync(seenDistDir), false);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

function makeDiffFixture() {
  const root = mkdtempSync(path.join(os.tmpdir(), 'diff-against-shipped-test-'));
  const packageRoot = path.join(root, 'package');
  const targetDir = path.join(root, 'target');
  mkdirSync(packageRoot, { recursive: true });
  mkdirSync(targetDir, { recursive: true });
  writeFileSync(path.join(packageRoot, 'CLAUDE.md'), 'line1\nline2\nline3\n');
  mkdirSync(path.join(packageRoot, 'docs', 'agents'), { recursive: true });
  writeFileSync(path.join(packageRoot, 'docs', 'agents', 'x.md'), 'shipped content\n');
  writeFileSync(path.join(packageRoot, 'package.json'), JSON.stringify({ scripts: {} }));
  const manifest = {
    copy: ['CLAUDE.md', 'docs/agents/x.md'],
    stub: {},
    merge: 'package.json',
    mergeKeys: [],
  };
  return { root, packageRoot, targetDir, manifest };
}

test('diffAgainstShipped reports not-shipped for a path outside the built dist', () => {
  const { root, packageRoot, targetDir, manifest } = makeDiffFixture();
  try {
    const result = diffAgainstShipped({
      packageRoot,
      targetDir,
      filePath: 'never-shipped.txt',
      manifest,
    });
    assert.deepEqual(result, { status: 'not-shipped' });
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('diffAgainstShipped reports missing for a shipped path absent from the target', () => {
  const { root, packageRoot, targetDir, manifest } = makeDiffFixture();
  try {
    const result = diffAgainstShipped({ packageRoot, targetDir, filePath: 'CLAUDE.md', manifest });
    assert.deepEqual(result, { status: 'missing' });
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('diffAgainstShipped reports current when the target already equals the shipped content', () => {
  const { root, packageRoot, targetDir, manifest } = makeDiffFixture();
  try {
    writeFileSync(path.join(targetDir, 'CLAUDE.md'), 'line1\nline2\nline3\n');
    const result = diffAgainstShipped({ packageRoot, targetDir, filePath: 'CLAUDE.md', manifest });
    assert.deepEqual(result, { status: 'current' });
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('diffAgainstShipped reports current when the only difference is CRLF line endings', () => {
  const { root, packageRoot, targetDir, manifest } = makeDiffFixture();
  try {
    writeFileSync(path.join(targetDir, 'CLAUDE.md'), 'line1\r\nline2\r\nline3\r\n');
    const result = diffAgainstShipped({ packageRoot, targetDir, filePath: 'CLAUDE.md', manifest });
    assert.deepEqual(result, { status: 'current' });
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('diffAgainstShipped returns a unified diff with the target as old and shipped as new', () => {
  const { root, packageRoot, targetDir, manifest } = makeDiffFixture();
  try {
    writeFileSync(path.join(targetDir, 'CLAUDE.md'), 'line1\nCHANGED\nline3\n');
    const result = diffAgainstShipped({ packageRoot, targetDir, filePath: 'CLAUDE.md', manifest });
    assert.equal(result.status, 'differs');
    assert.match(result.diff, /^-CHANGED$/m);
    assert.match(result.diff, /^\+line2$/m);
    assert.match(result.diff, /--- CLAUDE\.md \(yours\)/);
    assert.match(result.diff, /\+\+\+ CLAUDE\.md \(shipped\)/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('diffAgainstShipped normalizes a backslash path before matching the dist tree', () => {
  const { root, packageRoot, targetDir, manifest } = makeDiffFixture();
  try {
    mkdirSync(path.join(targetDir, 'docs', 'agents'), { recursive: true });
    writeFileSync(path.join(targetDir, 'docs', 'agents', 'x.md'), 'shipped content\n');
    const result = diffAgainstShipped({
      packageRoot,
      targetDir,
      filePath: 'docs' + String.fromCharCode(92) + 'agents' + String.fromCharCode(92) + 'x.md',
      manifest,
    });
    assert.deepEqual(result, { status: 'current' });
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

// --- Resolution pass: an injected `resolve` callback (see the Resolver typedef in
// dist-apply.mjs) settling conflict/collision/kept entries. ---

test('applyDist with a resolver overwrites a conflict resolved to overwrite, recording it exactly like an updated file', async () => {
  const { root, distDir, targetDir } = makeTempDirs();
  try {
    writeFileSync(path.join(distDir, 'doc.md'), 'first version\n');
    applyDist({ distDir, targetDir, ref: 'v1.0.0' });

    writeFileSync(path.join(targetDir, 'doc.md'), 'the consumer customized this\n');
    writeFileSync(path.join(distDir, 'doc.md'), 'second version\n');

    const plan = await applyDist({
      distDir,
      targetDir,
      ref: 'v1.1.0',
      resolve: () => 'overwrite',
    });

    assert.deepEqual(plan.conflict, []);
    assert.deepEqual(plan.resolved, ['doc.md']);
    assert.equal(readFileSync(path.join(targetDir, 'doc.md'), 'utf8'), 'second version\n');
    assert.equal(existsSync(path.join(targetDir, CONFLICT_DIR, 'doc.md')), false);

    const marker = JSON.parse(readFileSync(path.join(targetDir, VERSION_MARKER_FILE), 'utf8'));
    assert.ok(marker.files['doc.md']);

    // The next, resolver-free apply sees the recorded hash matching the target's content
    // and reports it updated — back under automatic updates, the whole point of resolving.
    writeFileSync(path.join(distDir, 'doc.md'), 'third version\n');
    const nextPlan = applyDist({ distDir, targetDir, ref: 'v1.2.0' });
    assert.deepEqual(nextPlan.toUpdate, ['doc.md']);
    assert.deepEqual(nextPlan.conflict, []);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('applyDist with a resolver overwrites a collision resolved to overwrite, then reports it updated next run', async () => {
  const { root, distDir, targetDir } = makeTempDirs();
  try {
    mkdirSync(path.join(distDir, 'scripts'), { recursive: true });
    writeFileSync(path.join(distDir, 'scripts', 'setup.mjs'), 'incoming seedling script\n');
    mkdirSync(path.join(targetDir, 'scripts'), { recursive: true });
    writeFileSync(path.join(targetDir, 'scripts', 'setup.mjs'), "the consumer's own script\n");

    const plan = await applyDist({
      distDir,
      targetDir,
      ref: 'v1.0.0',
      ownershipClassOf: harnessOnly('scripts/setup.mjs'),
      resolve: () => 'overwrite',
    });

    assert.deepEqual(plan.collision, []);
    assert.deepEqual(plan.resolved, ['scripts/setup.mjs']);
    assert.equal(
      readFileSync(path.join(targetDir, 'scripts', 'setup.mjs'), 'utf8'),
      'incoming seedling script\n',
    );

    writeFileSync(path.join(distDir, 'scripts', 'setup.mjs'), 'newer seedling script\n');
    const nextPlan = applyDist({
      distDir,
      targetDir,
      ref: 'v1.1.0',
      ownershipClassOf: harnessOnly('scripts/setup.mjs'),
    });
    assert.deepEqual(nextPlan.toUpdate, ['scripts/setup.mjs']);
    assert.deepEqual(nextPlan.collision, []);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('applyDist with a resolver overwrites a kept config file resolved to overwrite, clearing default-changed', async () => {
  const { root, distDir, targetDir } = makeTempDirs();
  try {
    writeFileSync(path.join(distDir, '.nvmrc'), '20\n');
    applyDist({ distDir, targetDir, ref: 'v1.0.0', ownershipClassOf: configOnly('.nvmrc') });

    writeFileSync(path.join(distDir, '.nvmrc'), '22\n');
    const plan = await applyDist({
      distDir,
      targetDir,
      ref: 'v1.1.0',
      ownershipClassOf: configOnly('.nvmrc'),
      resolve: () => 'overwrite',
    });

    assert.deepEqual(plan.kept, []);
    assert.deepEqual(plan.defaultChanged, []);
    assert.deepEqual(plan.resolved, ['.nvmrc']);
    assert.equal(readFileSync(path.join(targetDir, '.nvmrc'), 'utf8'), '22\n');

    // No more default-changed line: the recorded hash now matches the shipped content.
    const nextPlan = applyDist({
      distDir,
      targetDir,
      ref: 'v1.2.0',
      ownershipClassOf: configOnly('.nvmrc'),
    });
    assert.deepEqual(nextPlan.kept, ['.nvmrc']);
    assert.deepEqual(nextPlan.defaultChanged, []);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('applyDist with a scripted resolver answering keep leaves the file byte-for-byte alone and its outcome line unchanged', async () => {
  const { root, distDir, targetDir } = makeTempDirs();
  try {
    writeFileSync(path.join(distDir, 'doc.md'), 'first version\n');
    applyDist({ distDir, targetDir, ref: 'v1.0.0' });

    writeFileSync(path.join(targetDir, 'doc.md'), 'the consumer customized this\n');
    writeFileSync(path.join(distDir, 'doc.md'), 'second version\n');

    const before = readFileSync(path.join(targetDir, 'doc.md'));
    const plan = await applyDist({ distDir, targetDir, ref: 'v1.1.0', resolve: () => 'keep' });

    assert.deepEqual(plan.conflict, ['doc.md']);
    assert.deepEqual(plan.resolved, []);
    assert.ok(readFileSync(path.join(targetDir, 'doc.md')).equals(before));
    assert.equal(existsSync(path.join(targetDir, CONFLICT_DIR, 'doc.md')), true);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('applyDist resolver drives outcomes per path via a scripted decision map', async () => {
  const { root, distDir, targetDir } = makeTempDirs();
  try {
    writeFileSync(path.join(distDir, 'overwrite-me.md'), 'first\n');
    writeFileSync(path.join(distDir, 'keep-me.md'), 'first\n');
    applyDist({ distDir, targetDir, ref: 'v1.0.0' });

    writeFileSync(path.join(targetDir, 'overwrite-me.md'), 'consumer edit\n');
    writeFileSync(path.join(targetDir, 'keep-me.md'), 'consumer edit\n');
    writeFileSync(path.join(distDir, 'overwrite-me.md'), 'second\n');
    writeFileSync(path.join(distDir, 'keep-me.md'), 'second\n');

    const decisions = { 'overwrite-me.md': 'overwrite', 'keep-me.md': 'keep' };
    const plan = await applyDist({
      distDir,
      targetDir,
      ref: 'v1.1.0',
      resolve: ({ path: filePath }) => decisions[filePath],
    });

    assert.deepEqual(plan.resolved, ['overwrite-me.md']);
    assert.deepEqual(plan.conflict, ['keep-me.md']);
    assert.equal(readFileSync(path.join(targetDir, 'overwrite-me.md'), 'utf8'), 'second\n');
    assert.equal(readFileSync(path.join(targetDir, 'keep-me.md'), 'utf8'), 'consumer edit\n');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

const HAND_MERGED = 'alpha LOCAL+UPSTREAM\nbeta\ngamma\ndelta\nepsilon\n';

function conflictThenHandMerge(distDir, targetDir) {
  writeFileSync(path.join(distDir, 'doc.md'), MERGE_BASE);
  applyDist({ distDir, targetDir, ref: 'v1.0.0' });
  writeFileSync(path.join(targetDir, 'doc.md'), 'alpha LOCAL\nbeta\ngamma\ndelta\nepsilon\n');
  writeFileSync(path.join(distDir, 'doc.md'), 'alpha UPSTREAM\nbeta\ngamma\ndelta\nepsilon\n');
  assert.deepEqual(applyDist({ distDir, targetDir, ref: 'v1.1.0' }).conflict, ['doc.md']);
  writeFileSync(path.join(targetDir, 'doc.md'), HAND_MERGED);
}

test('applyDist with a resolver answering resolved leaves the file alone and records the incoming content as its base', async () => {
  const { root, distDir, targetDir } = makeTempDirs();
  try {
    conflictThenHandMerge(distDir, targetDir);

    const plan = await applyDist({ distDir, targetDir, ref: 'v1.1.0', resolve: () => 'resolved' });

    assert.deepEqual(plan.markedResolved, ['doc.md']);
    assert.deepEqual(plan.conflict, []);
    assert.equal(readFileSync(path.join(targetDir, 'doc.md'), 'utf8'), HAND_MERGED);
    assert.equal(existsSync(path.join(targetDir, CONFLICT_DIR, 'doc.md')), false);
    const incomingHash = contentHash(readFileSync(path.join(distDir, 'doc.md')));
    const marker = JSON.parse(readFileSync(path.join(targetDir, VERSION_MARKER_FILE), 'utf8'));
    assert.equal(marker.files['doc.md'], incomingHash);
    assert.equal(existsSync(path.join(targetDir, BASE_STORE_DIR, incomingHash)), true);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('applyDist merges a hand-resolved conflict on the next release instead of reporting it as a conflict again', async () => {
  const { root, distDir, targetDir } = makeTempDirs();
  try {
    conflictThenHandMerge(distDir, targetDir);
    await applyDist({ distDir, targetDir, ref: 'v1.1.0', resolve: () => 'resolved' });

    writeFileSync(
      path.join(distDir, 'doc.md'),
      'alpha UPSTREAM\nbeta\ngamma\ndelta\nepsilon v1.2\n',
    );
    const plan = applyDist({ distDir, targetDir, ref: 'v1.2.0' });

    assert.deepEqual(plan.conflict, []);
    assert.deepEqual(plan.toMerge, ['doc.md']);
    assert.equal(
      readFileSync(path.join(targetDir, 'doc.md'), 'utf8'),
      'alpha LOCAL+UPSTREAM\nbeta\ngamma\ndelta\nepsilon v1.2\n',
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('applyDist still reports a hand-merged conflict as a conflict on the next release when nobody answered resolved', () => {
  const { root, distDir, targetDir } = makeTempDirs();
  try {
    conflictThenHandMerge(distDir, targetDir);

    writeFileSync(
      path.join(distDir, 'doc.md'),
      'alpha UPSTREAM\nbeta\ngamma\ndelta\nepsilon v1.2\n',
    );
    const plan = applyDist({ distDir, targetDir, ref: 'v1.2.0' });

    assert.deepEqual(plan.conflict, ['doc.md']);
    assert.equal(readFileSync(path.join(targetDir, 'doc.md'), 'utf8'), HAND_MERGED);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('applyDist throws when resolve() answers resolved for a collision or kept entry, before writing', async () => {
  for (const ownershipClass of ['harness', 'config']) {
    const { root, distDir, targetDir } = makeTempDirs();
    try {
      writeFileSync(path.join(distDir, 'hook.mjs'), 'shipped\n');
      writeFileSync(path.join(targetDir, 'hook.mjs'), 'the consumer wrote this\n');

      await assert.rejects(
        applyDist({
          distDir,
          targetDir,
          ref: 'v1.0.0',
          ownershipClassOf: () => ownershipClass,
          resolve: () => 'resolved',
        }),
        /resolved.*conflict/,
      );
      assert.equal(
        readFileSync(path.join(targetDir, 'hook.mjs'), 'utf8'),
        'the consumer wrote this\n',
      );
      assert.equal(existsSync(path.join(targetDir, VERSION_MARKER_FILE)), false);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  }
});

test('applyDist with dryRun and a resolver reports what would be overwritten without writing anything', async () => {
  const { root, distDir, targetDir } = makeTempDirs();
  try {
    writeFileSync(path.join(distDir, 'doc.md'), 'first version\n');
    applyDist({ distDir, targetDir, ref: 'v1.0.0' });

    writeFileSync(path.join(targetDir, 'doc.md'), 'the consumer customized this\n');
    writeFileSync(path.join(distDir, 'doc.md'), 'second version\n');

    const before = readFileSync(path.join(targetDir, 'doc.md'));
    const markerBefore = readFileSync(path.join(targetDir, VERSION_MARKER_FILE));

    const plan = await applyDist({
      distDir,
      targetDir,
      ref: 'v1.1.0',
      dryRun: true,
      resolve: () => 'overwrite',
    });

    assert.deepEqual(plan.resolved, ['doc.md']);
    assert.deepEqual(plan.conflict, []);
    assert.ok(readFileSync(path.join(targetDir, 'doc.md')).equals(before));
    assert.ok(readFileSync(path.join(targetDir, VERSION_MARKER_FILE)).equals(markerBefore));
    // The first, real apply already recorded doc.md's base blob for its own content — this
    // dry run must not add a second one for the incoming content it would have overwritten
    // with.
    assert.equal(
      readdirSync(path.join(targetDir, BASE_STORE_DIR)).length,
      1,
      'dry run must not stage a new base blob',
    );
    assert.equal(existsSync(path.join(targetDir, CONFLICT_DIR)), false);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('applyDist throws when resolve() returns anything other than overwrite or keep, before writing', async () => {
  const { root, distDir, targetDir } = makeTempDirs();
  try {
    writeFileSync(path.join(distDir, 'doc.md'), 'first version\n');
    applyDist({ distDir, targetDir, ref: 'v1.0.0' });
    writeFileSync(path.join(targetDir, 'doc.md'), 'the consumer customized this\n');
    writeFileSync(path.join(distDir, 'doc.md'), 'second version\n');

    await assert.rejects(
      applyDist({ distDir, targetDir, ref: 'v1.1.0', resolve: () => 'discard' }),
      /overwrite.*keep/,
    );
    assert.equal(
      readFileSync(path.join(targetDir, 'doc.md'), 'utf8'),
      'the consumer customized this\n',
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('applyDist without a resolver returns the plan synchronously, unchanged from before this parameter existed', () => {
  const { root, distDir, targetDir } = makeTempDirs();
  try {
    writeFileSync(path.join(distDir, 'doc.md'), 'content\n');
    const plan = applyDist({ distDir, targetDir, ref: 'v1.0.0' });
    // Not a Promise — a caller that never passes `resolve` still gets the plan object back
    // directly, exactly as every test above this section already assumes.
    assert.equal(plan instanceof Promise, false);
    assert.deepEqual(plan.toCreate, ['doc.md']);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('applyDist with createForceResolver: bare --force overwrites every conflict and collision, leaves kept config untouched', async () => {
  const { root, distDir, targetDir } = makeTempDirs();
  try {
    mkdirSync(path.join(distDir, 'scripts'), { recursive: true });
    writeFileSync(path.join(distDir, 'doc.md'), 'first\n');
    writeFileSync(path.join(distDir, 'scripts', 'setup.mjs'), 'incoming script\n');
    writeFileSync(path.join(distDir, '.nvmrc'), '20\n');
    const ownershipClassOf = (filePath) =>
      ({ 'doc.md': 'merge', 'scripts/setup.mjs': 'harness', '.nvmrc': 'config' })[filePath];

    applyDist({ distDir, targetDir, ref: 'v1.0.0', ownershipClassOf });

    // doc.md becomes a conflict, scripts/setup.mjs a collision (a namespace clash: its
    // content differs from incoming, and its marker entry is dropped to simulate a path
    // apply never recorded), .nvmrc stays kept.
    writeFileSync(path.join(targetDir, 'doc.md'), 'consumer edit\n');
    writeFileSync(path.join(distDir, 'doc.md'), 'second\n');
    writeFileSync(path.join(targetDir, 'scripts', 'setup.mjs'), "the consumer's own script\n");
    const marker = JSON.parse(readFileSync(path.join(targetDir, VERSION_MARKER_FILE), 'utf8'));
    delete marker.files['scripts/setup.mjs'];
    writeFileSync(path.join(targetDir, VERSION_MARKER_FILE), JSON.stringify(marker, null, 2));

    const dryPlan = applyDist({ distDir, targetDir, dryRun: true, ownershipClassOf });
    assert.deepEqual(dryPlan.conflict, ['doc.md']);
    assert.deepEqual(dryPlan.collision, ['scripts/setup.mjs']);
    assert.deepEqual(dryPlan.kept, ['.nvmrc']);

    const resolve = createForceResolver([], [...dryPlan.conflict, ...dryPlan.collision]);
    const plan = await applyDist({ distDir, targetDir, ref: 'v1.1.0', ownershipClassOf, resolve });

    assert.deepEqual(plan.resolved.sort(), ['doc.md', 'scripts/setup.mjs']);
    assert.deepEqual(plan.kept, ['.nvmrc']);
    assert.equal(readFileSync(path.join(targetDir, 'doc.md'), 'utf8'), 'second\n');
    assert.equal(
      readFileSync(path.join(targetDir, 'scripts', 'setup.mjs'), 'utf8'),
      'incoming script\n',
    );
    // Bare --force never touches kept config, whatever it contains.
    assert.equal(readFileSync(path.join(targetDir, '.nvmrc'), 'utf8'), '20\n');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

// Windows refuses a truncating open of a file that another process has memory-mapped
// (ERROR_USER_MAPPED_FILE, which libuv surfaces as `UNKNOWN`). Real-time scanners map a
// freshly written file for a few milliseconds, and applyDist rewrites the marker once per
// applied file, so a run of any size races them. The holder below maps the marker for a
// short window, the way a scanner would, and applyDist must ride it out.
test(
  'applyDist survives a marker rewrite that transiently fails because another process has the marker mapped',
  {
    skip:
      process.platform !== 'win32' &&
      'memory-mapped file semantics under test are Windows-specific',
  },
  async () => {
    const { root, distDir, targetDir } = makeTempDirs();
    try {
      const ownershipClassOf = harnessOnly('CLAUDE.md');
      writeFileSync(path.join(distDir, 'CLAUDE.md'), 'first version');
      applyDist({ distDir, targetDir, ref: 'v1.0.0', ownershipClassOf });
      writeFileSync(path.join(distDir, 'CLAUDE.md'), 'second version');

      const markerPath = path.join(targetDir, VERSION_MARKER_FILE);
      const holder = spawn('powershell.exe', [
        '-NoProfile',
        '-ExecutionPolicy',
        'Bypass',
        '-Command',
        [
          `$fs = [System.IO.File]::Open('${markerPath}', 'Open', 'ReadWrite', 'ReadWrite, Delete')`,
          '$mmf = [System.IO.MemoryMappedFiles.MemoryMappedFile]::CreateFromFile($fs, [NullString]::Value, 0, [System.IO.MemoryMappedFiles.MemoryMappedFileAccess]::ReadWrite, [System.IO.HandleInheritability]::None, $true)',
          '$view = $mmf.CreateViewAccessor(0, 0, [System.IO.MemoryMappedFiles.MemoryMappedFileAccess]::ReadWrite)',
          '$null = $view.ReadByte(0)',
          "'mapped'",
          'Start-Sleep -Milliseconds 400',
          '$view.Dispose(); $mmf.Dispose(); $fs.Dispose()',
        ].join('; '),
      ]);
      await new Promise((resolve) =>
        holder.stdout.on('data', (chunk) => String(chunk).includes('mapped') && resolve()),
      );
      try {
        applyDist({ distDir, targetDir, ref: 'v2.0.0', ownershipClassOf });
      } finally {
        holder.kill();
      }

      assert.equal(readFileSync(path.join(targetDir, 'CLAUDE.md'), 'utf8'), 'second version');
      assert.equal(JSON.parse(readFileSync(markerPath, 'utf8')).ref, 'v2.0.0');
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  },
);
