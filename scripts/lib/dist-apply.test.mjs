import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, readFileSync, existsSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import {
  planApply,
  applyDist,
  applyFromSource,
  mergePackageJson,
  relativeImportSpecifiers,
  threeWayMerge,
  VERSION_MARKER_FILE,
  BASE_STORE_DIR,
} from './dist-apply.mjs';
import { fileURLToPath } from 'node:url';

test('planApply queues files missing from the target as toCreate, without calling classify', () => {
  const plan = planApply(['a.txt', 'b.txt'], [], () => {
    throw new Error('classify should not be called for missing entries');
  });
  assert.deepEqual(plan.toCreate, ['a.txt', 'b.txt']);
  assert.deepEqual(plan.toUpdate, []);
  assert.deepEqual(plan.skip, []);
});

test('planApply routes existing target files by classification', () => {
  const classify = (p) => ({ a: 'matchesLastApplied', b: 'locallyEdited' })[p];
  const plan = planApply(['a', 'b'], ['a', 'b'], classify);
  assert.deepEqual(plan.toUpdate, ['a']);
  assert.deepEqual(plan.skip, ['b']);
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
    writeFileSync(path.join(distDir, 'CLAUDE.md'), 'root tooling doc');
    writeFileSync(path.join(distDir, 'docs', 'agents.md'), 'agent doc');
    writeFileSync(path.join(distDir, 'package.json'), JSON.stringify({ scripts: { x: 'node x' } }));

    const plan = applyDist({ distDir, targetDir, ref: 'v1.0.0' });

    assert.deepEqual(plan.toCreate.sort(), ['CLAUDE.md', 'docs/agents.md']);
    assert.equal(plan.mergePackageJson, true);
    assert.equal(readFileSync(path.join(targetDir, 'CLAUDE.md'), 'utf8'), 'root tooling doc');
    assert.equal(readFileSync(path.join(targetDir, 'docs', 'agents.md'), 'utf8'), 'agent doc');

    const targetPackageJson = JSON.parse(
      readFileSync(path.join(targetDir, 'package.json'), 'utf8'),
    );
    assert.deepEqual(targetPackageJson.scripts, { x: 'node x' });

    const marker = JSON.parse(readFileSync(path.join(targetDir, VERSION_MARKER_FILE), 'utf8'));
    assert.equal(marker.ref, 'v1.0.0');
    assert.ok(marker.files['CLAUDE.md']);
    assert.ok(marker.files['docs/agents.md']);
    assert.ok(marker.files['package.json']);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('applyDist with dryRun computes the plan without writing anything', () => {
  const { root, distDir, targetDir } = makeTempDirs();
  try {
    writeFileSync(path.join(distDir, 'CLAUDE.md'), 'root tooling doc');
    writeFileSync(path.join(distDir, 'package.json'), JSON.stringify({ scripts: {} }));

    const plan = applyDist({ distDir, targetDir, dryRun: true });

    assert.deepEqual(plan.toCreate, ['CLAUDE.md']);
    assert.equal(existsSync(path.join(targetDir, 'CLAUDE.md')), false);
    assert.equal(existsSync(path.join(targetDir, VERSION_MARKER_FILE)), false);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('applyDist updates a target file unchanged since last apply when dist content differs', () => {
  const { root, distDir, targetDir } = makeTempDirs();
  try {
    writeFileSync(path.join(distDir, 'CLAUDE.md'), 'first version');
    applyDist({ distDir, targetDir, ref: 'v1.0.0' });

    writeFileSync(path.join(distDir, 'CLAUDE.md'), 'second version');
    const plan = applyDist({ distDir, targetDir, ref: 'v1.1.0' });

    assert.deepEqual(plan.toUpdate, ['CLAUDE.md']);
    assert.equal(readFileSync(path.join(targetDir, 'CLAUDE.md'), 'utf8'), 'second version');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('applyDist leaves a locally-edited file untouched and reports it in skip', () => {
  const { root, distDir, targetDir } = makeTempDirs();
  try {
    writeFileSync(path.join(distDir, 'CLAUDE.md'), 'first version');
    applyDist({ distDir, targetDir, ref: 'v1.0.0' });

    writeFileSync(path.join(targetDir, 'CLAUDE.md'), 'the consumer customized this');
    writeFileSync(path.join(distDir, 'CLAUDE.md'), 'second version');
    const plan = applyDist({ distDir, targetDir, ref: 'v1.1.0' });

    assert.deepEqual(plan.skip, ['CLAUDE.md']);
    assert.equal(
      readFileSync(path.join(targetDir, 'CLAUDE.md'), 'utf8'),
      'the consumer customized this',
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('applyDist keeps a skipped file locally-edited forever, even across repeated runs', () => {
  const { root, distDir, targetDir } = makeTempDirs();
  try {
    writeFileSync(path.join(distDir, 'CLAUDE.md'), 'first version');
    applyDist({ distDir, targetDir, ref: 'v1.0.0' });

    writeFileSync(path.join(targetDir, 'CLAUDE.md'), 'the consumer customized this');
    applyDist({ distDir, targetDir, ref: 'v1.1.0' });

    writeFileSync(path.join(distDir, 'CLAUDE.md'), 'third version');
    const plan = applyDist({ distDir, targetDir, ref: 'v1.2.0' });

    assert.deepEqual(plan.skip, ['CLAUDE.md']);
    assert.equal(
      readFileSync(path.join(targetDir, 'CLAUDE.md'), 'utf8'),
      'the consumer customized this',
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('applyDist merges a locally-edited file cleanly when the edit and the upstream change touch different lines', () => {
  const { root, distDir, targetDir } = makeTempDirs();
  try {
    writeFileSync(path.join(distDir, 'CLAUDE.md'), MERGE_BASE);
    applyDist({ distDir, targetDir, ref: 'v1.0.0' });

    writeFileSync(path.join(targetDir, 'CLAUDE.md'), 'alpha EDITED\nbeta\ngamma\ndelta\nepsilon\n');
    writeFileSync(path.join(distDir, 'CLAUDE.md'), 'alpha\nbeta\ngamma\ndelta\nepsilon UPDATED\n');
    const plan = applyDist({ distDir, targetDir, ref: 'v1.1.0' });

    assert.deepEqual(plan.toMerge, ['CLAUDE.md']);
    assert.deepEqual(plan.skip, []);
    assert.equal(
      readFileSync(path.join(targetDir, 'CLAUDE.md'), 'utf8'),
      'alpha EDITED\nbeta\ngamma\ndelta\nepsilon UPDATED\n',
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('applyDist merges the same consumer edit again on a later release, so it survives repeated releases', () => {
  const { root, distDir, targetDir } = makeTempDirs();
  try {
    writeFileSync(path.join(distDir, 'CLAUDE.md'), MERGE_BASE);
    applyDist({ distDir, targetDir, ref: 'v1.0.0' });

    writeFileSync(path.join(targetDir, 'CLAUDE.md'), 'alpha EDITED\nbeta\ngamma\ndelta\nepsilon\n');
    writeFileSync(path.join(distDir, 'CLAUDE.md'), 'alpha\nbeta\ngamma\ndelta\nepsilon UPDATED\n');
    applyDist({ distDir, targetDir, ref: 'v1.1.0' });

    // A second release changes yet another, still-separate line. If the marker had
    // recorded the merged blend itself instead of the plain incoming content, this run
    // would see current === marker and silently overwrite via toUpdate, destroying the
    // consumer's edit — this is the regression this test locks in.
    writeFileSync(
      path.join(distDir, 'CLAUDE.md'),
      'alpha\nbeta\ngamma\ndelta CHANGED\nepsilon UPDATED\n',
    );
    const plan = applyDist({ distDir, targetDir, ref: 'v1.2.0' });

    assert.deepEqual(plan.toMerge, ['CLAUDE.md']);
    assert.deepEqual(plan.toUpdate, []);
    assert.equal(
      readFileSync(path.join(targetDir, 'CLAUDE.md'), 'utf8'),
      'alpha EDITED\nbeta\ngamma\ndelta CHANGED\nepsilon UPDATED\n',
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('applyDist leaves an overlapping conflict byte-for-byte untouched, with no partial write and no conflict markers', () => {
  const { root, distDir, targetDir } = makeTempDirs();
  try {
    writeFileSync(path.join(distDir, 'CLAUDE.md'), MERGE_BASE);
    applyDist({ distDir, targetDir, ref: 'v1.0.0' });

    writeFileSync(path.join(targetDir, 'CLAUDE.md'), 'alpha LOCAL\nbeta\ngamma\ndelta\nepsilon\n');
    writeFileSync(path.join(distDir, 'CLAUDE.md'), 'alpha INCOMING\nbeta\ngamma\ndelta\nepsilon\n');
    const plan = applyDist({ distDir, targetDir, ref: 'v1.1.0' });

    assert.deepEqual(plan.skip, ['CLAUDE.md']);
    assert.deepEqual(plan.toMerge, []);
    const content = readFileSync(path.join(targetDir, 'CLAUDE.md'), 'utf8');
    assert.equal(content, 'alpha LOCAL\nbeta\ngamma\ndelta\nepsilon\n');
    assert.ok(!content.includes('<<<<<<<'));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('applyDist skips a locally-edited file with no stored base exactly as before this feature, no merge attempted', () => {
  const { root, distDir, targetDir } = makeTempDirs();
  try {
    writeFileSync(path.join(distDir, 'CLAUDE.md'), MERGE_BASE);
    applyDist({ distDir, targetDir, ref: 'v1.0.0' });

    // Simulate a pre-feature divergence: the marker entry exists (this file was applied
    // before), but its base blob was never stored (or has since been pruned) — a
    // real .seedling-version predating this ticket looks exactly like this.
    rmSync(path.join(targetDir, BASE_STORE_DIR), { recursive: true, force: true });

    writeFileSync(path.join(targetDir, 'CLAUDE.md'), 'alpha EDITED\nbeta\ngamma\ndelta\nepsilon\n');
    writeFileSync(path.join(distDir, 'CLAUDE.md'), 'alpha\nbeta\ngamma\ndelta\nepsilon UPDATED\n');
    const plan = applyDist({ distDir, targetDir, ref: 'v1.1.0' });

    assert.deepEqual(plan.skip, ['CLAUDE.md']);
    assert.deepEqual(plan.toMerge, []);
    assert.equal(
      readFileSync(path.join(targetDir, 'CLAUDE.md'), 'utf8'),
      'alpha EDITED\nbeta\ngamma\ndelta\nepsilon\n',
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('applyDist stores a base blob for every write — created, updated, repaired, and merged alike', () => {
  const { root, distDir, targetDir } = makeTempDirs();
  try {
    writeFileSync(path.join(distDir, 'CLAUDE.md'), MERGE_BASE);
    const createPlan = applyDist({ distDir, targetDir, ref: 'v1.0.0' });
    const createdHash = JSON.parse(readFileSync(path.join(targetDir, VERSION_MARKER_FILE), 'utf8'))
      .files['CLAUDE.md'];
    assert.deepEqual(createPlan.toCreate, ['CLAUDE.md']);
    assert.ok(existsSync(path.join(targetDir, BASE_STORE_DIR, createdHash)));

    writeFileSync(path.join(distDir, 'CLAUDE.md'), MERGE_BASE + 'zeta\n');
    const updatePlan = applyDist({ distDir, targetDir, ref: 'v1.1.0' });
    const updatedHash = JSON.parse(readFileSync(path.join(targetDir, VERSION_MARKER_FILE), 'utf8'))
      .files['CLAUDE.md'];
    assert.deepEqual(updatePlan.toUpdate, ['CLAUDE.md']);
    assert.ok(existsSync(path.join(targetDir, BASE_STORE_DIR, updatedHash)));

    writeFileSync(
      path.join(targetDir, 'CLAUDE.md'),
      'alpha EDITED\nbeta\ngamma\ndelta\nepsilon\nzeta\n',
    );
    writeFileSync(path.join(distDir, 'CLAUDE.md'), MERGE_BASE + 'zeta UPDATED\n');
    const mergePlan = applyDist({ distDir, targetDir, ref: 'v1.2.0' });
    const mergedRoundHash = JSON.parse(
      readFileSync(path.join(targetDir, VERSION_MARKER_FILE), 'utf8'),
    ).files['CLAUDE.md'];
    assert.deepEqual(mergePlan.toMerge, ['CLAUDE.md']);
    assert.ok(existsSync(path.join(targetDir, BASE_STORE_DIR, mergedRoundHash)));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('applyDist merges a CRLF local variant against the LF base/incoming without line-ending-only conflicts, writing LF', () => {
  const { root, distDir, targetDir } = makeTempDirs();
  try {
    writeFileSync(path.join(distDir, 'CLAUDE.md'), MERGE_BASE);
    applyDist({ distDir, targetDir, ref: 'v1.0.0' });

    // Windows tooling turned the whole tree CRLF; the consumer's genuine edit rides
    // along on line one.
    writeFileSync(
      path.join(targetDir, 'CLAUDE.md'),
      'alpha EDITED\r\nbeta\r\ngamma\r\ndelta\r\nepsilon\r\n',
    );
    writeFileSync(path.join(distDir, 'CLAUDE.md'), 'alpha\nbeta\ngamma\ndelta\nepsilon UPDATED\n');
    const plan = applyDist({ distDir, targetDir, ref: 'v1.1.0' });

    assert.deepEqual(plan.toMerge, ['CLAUDE.md']);
    assert.deepEqual(plan.skip, []);
    assert.equal(
      readFileSync(path.join(targetDir, 'CLAUDE.md'), 'utf8'),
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
    // skipped), while the genuinely missing import is irrelevant to this guard (it only
    // flags imports of files apply itself skipped).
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

test('applyDist degrades to skip-and-report when the merge engine cannot be spawned, flagging it explicitly', () => {
  const { root, distDir, targetDir } = makeTempDirs();
  try {
    writeFileSync(path.join(distDir, 'CLAUDE.md'), MERGE_BASE);
    applyDist({ distDir, targetDir, ref: 'v1.0.0' });

    writeFileSync(path.join(targetDir, 'CLAUDE.md'), 'alpha EDITED\nbeta\ngamma\ndelta\nepsilon\n');
    writeFileSync(path.join(distDir, 'CLAUDE.md'), 'alpha\nbeta\ngamma\ndelta\nepsilon UPDATED\n');
    const spawnMergeFile = () => ({
      error: Object.assign(new Error('spawn git ENOENT'), { code: 'ENOENT' }),
    });
    const plan = applyDist({ distDir, targetDir, ref: 'v1.1.0', spawnMergeFile });

    assert.deepEqual(plan.skip, ['CLAUDE.md']);
    assert.deepEqual(plan.toMerge, []);
    assert.equal(plan.mergeEngineUnavailable, true);
    assert.equal(
      readFileSync(path.join(targetDir, 'CLAUDE.md'), 'utf8'),
      'alpha EDITED\nbeta\ngamma\ndelta\nepsilon\n',
    );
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
    assert.deepEqual(plan.skip, ['conflict-me.md']);
    assert.equal(
      readFileSync(path.join(targetDir, 'merge-me.md'), 'utf8'),
      'alpha EDITED\nbeta\ngamma\ndelta\nepsilon\n',
    );
    assert.equal(
      readFileSync(path.join(targetDir, 'conflict-me.md'), 'utf8'),
      'alpha LOCAL\nbeta\ngamma\ndelta\nepsilon\n',
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('applyDist interrupted after writing files still records their checksums, so the next run updates instead of skipping', () => {
  const { root, distDir, targetDir } = makeTempDirs();
  try {
    writeFileSync(path.join(distDir, 'CLAUDE.md'), 'first version');
    writeFileSync(path.join(distDir, 'package.json'), JSON.stringify({ scripts: {} }));
    applyDist({ distDir, targetDir, ref: 'v1.0.0' });

    // The consumer's package.json becomes malformed, so the next apply writes its
    // files and then throws in the merge step — after the file writes, before the
    // final marker write.
    writeFileSync(path.join(targetDir, 'package.json'), '{ not json');
    writeFileSync(path.join(distDir, 'CLAUDE.md'), 'second version');
    assert.throws(() => applyDist({ distDir, targetDir, ref: 'v1.1.0' }));
    assert.equal(readFileSync(path.join(targetDir, 'CLAUDE.md'), 'utf8'), 'second version');

    // Once the consumer repairs their package.json, the interrupted run's writes
    // must not read as local edits.
    writeFileSync(path.join(targetDir, 'package.json'), JSON.stringify({ scripts: {} }));
    writeFileSync(path.join(distDir, 'CLAUDE.md'), 'third version');
    const plan = applyDist({ distDir, targetDir, ref: 'v1.2.0' });

    assert.deepEqual(plan.skip, []);
    assert.equal(readFileSync(path.join(targetDir, 'CLAUDE.md'), 'utf8'), 'third version');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('applyDist resyncs a stale marker entry when the target file already equals the incoming content', () => {
  const { root, distDir, targetDir } = makeTempDirs();
  try {
    writeFileSync(path.join(distDir, 'CLAUDE.md'), 'shipped content');
    applyDist({ distDir, targetDir, ref: 'v1.0.0' });

    // Simulate any historical desync: the marker entry no longer matches the
    // tree, but the tree holds exactly what dist ships (e.g. the consumer copied
    // the shipped file back over a stranded one).
    const markerPath = path.join(targetDir, VERSION_MARKER_FILE);
    const marker = JSON.parse(readFileSync(markerPath, 'utf8'));
    marker.files['CLAUDE.md'] = 'f'.repeat(64);
    writeFileSync(markerPath, JSON.stringify(marker));

    const repairPlan = applyDist({ distDir, targetDir, ref: 'v1.0.0' });
    assert.deepEqual(repairPlan.skip, []);
    assert.deepEqual(repairPlan.toRepair, ['CLAUDE.md']);

    // The resynced marker must make the next real update apply normally.
    writeFileSync(path.join(distDir, 'CLAUDE.md'), 'newer shipped content');
    const updatePlan = applyDist({ distDir, targetDir, ref: 'v1.1.0' });
    assert.deepEqual(updatePlan.toUpdate, ['CLAUDE.md']);
    assert.equal(readFileSync(path.join(targetDir, 'CLAUDE.md'), 'utf8'), 'newer shipped content');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('applyDist repairs a target file that is the CRLF variant of the incoming content, even with a stale marker', () => {
  const { root, distDir, targetDir } = makeTempDirs();
  try {
    writeFileSync(path.join(distDir, 'CLAUDE.md'), 'line one\nline two\n');
    applyDist({ distDir, targetDir, ref: 'v1.0.0' });

    // The tree turns CRLF (Windows tooling), and the marker entry goes stale —
    // the velato state: content identical to shipped, line endings aside.
    writeFileSync(path.join(targetDir, 'CLAUDE.md'), 'line one\r\nline two\r\n');
    const markerPath = path.join(targetDir, VERSION_MARKER_FILE);
    const marker = JSON.parse(readFileSync(markerPath, 'utf8'));
    marker.files['CLAUDE.md'] = 'f'.repeat(64);
    writeFileSync(markerPath, JSON.stringify(marker));

    const plan = applyDist({ distDir, targetDir, ref: 'v1.0.0' });

    assert.deepEqual(plan.skip, []);
    assert.deepEqual(plan.toRepair, ['CLAUDE.md']);
    assert.equal(readFileSync(path.join(targetDir, 'CLAUDE.md'), 'utf8'), 'line one\nline two\n');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('applyDist updates a target file that is the CRLF variant of what the marker recorded', () => {
  const { root, distDir, targetDir } = makeTempDirs();
  try {
    writeFileSync(path.join(distDir, 'CLAUDE.md'), 'old content\n');
    applyDist({ distDir, targetDir, ref: 'v1.0.0' });

    writeFileSync(path.join(targetDir, 'CLAUDE.md'), 'old content\r\n');
    writeFileSync(path.join(distDir, 'CLAUDE.md'), 'new content\n');
    const plan = applyDist({ distDir, targetDir, ref: 'v1.1.0' });

    assert.deepEqual(plan.skip, []);
    assert.deepEqual(plan.toUpdate, ['CLAUDE.md']);
    assert.equal(readFileSync(path.join(targetDir, 'CLAUDE.md'), 'utf8'), 'new content\n');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('applyDist never normalizes binary content — a NUL-bearing file differing in 0x0D stays skipped', () => {
  const { root, distDir, targetDir } = makeTempDirs();
  try {
    writeFileSync(path.join(distDir, 'asset.bin'), Buffer.from([0x00, 0x61, 0x0d, 0x0a, 0x62]));
    applyDist({ distDir, targetDir, ref: 'v1.0.0' });

    writeFileSync(path.join(targetDir, 'asset.bin'), Buffer.from([0x00, 0x61, 0x0a, 0x62]));
    writeFileSync(path.join(distDir, 'asset.bin'), Buffer.from([0x00, 0x61, 0x0d, 0x0a, 0x63]));
    const plan = applyDist({ distDir, targetDir, ref: 'v1.1.0' });

    assert.deepEqual(plan.skip, ['asset.bin']);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('applyDist still skips a text file edited beyond its line endings', () => {
  const { root, distDir, targetDir } = makeTempDirs();
  try {
    writeFileSync(path.join(distDir, 'CLAUDE.md'), 'line one\nline two\n');
    applyDist({ distDir, targetDir, ref: 'v1.0.0' });

    writeFileSync(path.join(targetDir, 'CLAUDE.md'), 'line one\r\nline two, but mine\r\n');
    writeFileSync(path.join(distDir, 'CLAUDE.md'), 'line one\nline three\n');
    const plan = applyDist({ distDir, targetDir, ref: 'v1.1.0' });

    assert.deepEqual(plan.skip, ['CLAUDE.md']);
    assert.equal(
      readFileSync(path.join(targetDir, 'CLAUDE.md'), 'utf8'),
      'line one\r\nline two, but mine\r\n',
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('applyDist reports a written file whose relative import points at a skipped file', () => {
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
    // genuine conflict (not one ticket 31's three-way merge can resolve), so this stays
    // skipped and keeps exercising the broken-import guard exactly as before that feature.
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

    assert.deepEqual(plan.skip, ['lib/dep.mjs']);
    assert.deepEqual(plan.brokenImports, [
      { importer: 'lib/entry.mjs', dependency: 'lib/dep.mjs' },
    ]);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('applyDist reports no broken imports when skipped files are imported by nothing it wrote', () => {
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

    assert.deepEqual(plan.skip, ['standalone.mjs']);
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
    // file is skipped so the guard has a live skip list to check against.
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

    assert.deepEqual(plan.skip, ['sibling.mjs']);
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

    assert.ok(plan.toCreate.includes('CLAUDE.md'));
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

    // Upstream shipped no change to this file between the two applies, so the three-way
    // merge (base === incoming) auto-resolves cleanly to the consumer's own content —
    // this is now `toMerge`, not `skip`, but the write is a no-op either way.
    assert.ok(plan.toMerge.includes('.claude/hooks/lib/quality-gate-steps.mjs'));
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
      writeFileSync(path.join(distDir, 'CLAUDE.md'), 'first version');
      applyDist({ distDir, targetDir, ref: 'v1.0.0' });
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
        applyDist({ distDir, targetDir, ref: 'v2.0.0' });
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
