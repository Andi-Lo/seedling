import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  mkdtempSync,
  mkdirSync,
  symlinkSync,
  rmSync,
  readdirSync,
  lstatSync,
  existsSync,
} from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { planSync, syncSkills, defaultSourceDir, defaultTargetDir } from './skills-sync.mjs';

test('defaultSourceDir uses SKILLS_SOURCE_DIR when set', () => {
  assert.equal(defaultSourceDir({ SKILLS_SOURCE_DIR: '/custom/source' }), '/custom/source');
});

test('defaultSourceDir falls back to ~/.agents/skills when unset', () => {
  assert.equal(defaultSourceDir({}), path.join(os.homedir(), '.agents', 'skills'));
});

test('defaultTargetDir uses SKILLS_TARGET_DIR when set', () => {
  assert.equal(defaultTargetDir({ SKILLS_TARGET_DIR: '/custom/target' }), '/custom/target');
});

test('defaultTargetDir falls back to ~/.claude/skills when unset', () => {
  assert.equal(defaultTargetDir({}), path.join(os.homedir(), '.claude', 'skills'));
});

test('planSync queues source skills missing from target', () => {
  const plan = planSync(['a', 'b'], [], () => {
    throw new Error('classify should not be called for missing entries');
  });
  assert.deepEqual(plan.toCreate, ['a', 'b']);
});

test('planSync buckets existing target entries by classification', () => {
  const classify = (name) => ({ a: 'linked', b: 'dangling', c: 'occupied' })[name];
  const plan = planSync(['a', 'b', 'c'], ['a', 'b', 'c'], classify);
  assert.deepEqual(plan.toCreate, []);
  assert.deepEqual(plan.linked, ['a']);
  assert.deepEqual(plan.dangling, ['b']);
  assert.deepEqual(plan.occupied, ['c']);
});

test('planSync surfaces dangling links that have no matching source skill', () => {
  const classify = (name) => ({ orphan: 'dangling' })[name];
  const plan = planSync([], ['orphan'], classify);
  assert.deepEqual(plan.dangling, ['orphan']);
});

function makeTempSkillsDirs() {
  const root = mkdtempSync(path.join(os.tmpdir(), 'skills-sync-test-'));
  const sourceDir = path.join(root, 'source');
  const targetDir = path.join(root, 'target');
  mkdirSync(sourceDir, { recursive: true });
  mkdirSync(targetDir, { recursive: true });
  return { root, sourceDir, targetDir };
}

test('syncSkills creates junctions for every source skill missing from the target', () => {
  const { root, sourceDir, targetDir } = makeTempSkillsDirs();
  try {
    mkdirSync(path.join(sourceDir, 'alpha'));
    mkdirSync(path.join(sourceDir, 'beta'));

    const plan = syncSkills({ sourceDir, targetDir });

    assert.deepEqual(plan.toCreate.sort(), ['alpha', 'beta']);
    assert.deepEqual(readdirSync(targetDir).sort(), ['alpha', 'beta']);
    assert.ok(lstatSync(path.join(targetDir, 'alpha')).isSymbolicLink());
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('syncSkills leaves an already-linked skill alone', () => {
  const { root, sourceDir, targetDir } = makeTempSkillsDirs();
  try {
    mkdirSync(path.join(sourceDir, 'alpha'));
    symlinkSync(path.join(sourceDir, 'alpha'), path.join(targetDir, 'alpha'), 'junction');

    const plan = syncSkills({ sourceDir, targetDir });

    assert.deepEqual(plan.toCreate, []);
    assert.deepEqual(plan.linked, ['alpha']);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('syncSkills reports a dangling link and leaves it by default', () => {
  const { root, sourceDir, targetDir } = makeTempSkillsDirs();
  try {
    mkdirSync(path.join(sourceDir, 'gone'));
    symlinkSync(path.join(sourceDir, 'gone'), path.join(targetDir, 'gone'), 'junction');
    rmSync(path.join(sourceDir, 'gone'), { recursive: true });

    const plan = syncSkills({ sourceDir, targetDir });

    assert.deepEqual(plan.dangling, ['gone']);
    assert.ok(lstatSync(path.join(targetDir, 'gone')).isSymbolicLink());
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('syncSkills with prune removes a dangling link whose source is gone for good', () => {
  const { root, sourceDir, targetDir } = makeTempSkillsDirs();
  try {
    mkdirSync(path.join(sourceDir, 'no-source-anymore'));
    symlinkSync(
      path.join(sourceDir, 'no-source-anymore'),
      path.join(targetDir, 'stale-name'),
      'junction',
    );
    rmSync(path.join(sourceDir, 'no-source-anymore'), { recursive: true });

    const plan = syncSkills({ sourceDir, targetDir, prune: true });

    assert.deepEqual(plan.dangling, ['stale-name']);
    assert.equal(existsSync(path.join(targetDir, 'stale-name')), false);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('syncSkills throws a clear error when the source directory does not exist', () => {
  const { root, sourceDir, targetDir } = makeTempSkillsDirs();
  rmSync(sourceDir, { recursive: true, force: true });
  try {
    assert.throws(() => syncSkills({ sourceDir, targetDir }), /source directory does not exist/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('syncSkills throws a clear error when the target directory does not exist', () => {
  const { root, sourceDir, targetDir } = makeTempSkillsDirs();
  rmSync(targetDir, { recursive: true, force: true });
  try {
    assert.throws(() => syncSkills({ sourceDir, targetDir }), /target directory does not exist/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('syncSkills with dryRun reports the plan but makes no filesystem changes', () => {
  const { root, sourceDir, targetDir } = makeTempSkillsDirs();
  try {
    mkdirSync(path.join(sourceDir, 'alpha'));
    symlinkSync(
      path.join(sourceDir, 'missing-source'),
      path.join(targetDir, 'stale-name'),
      'junction',
    );

    const plan = syncSkills({ sourceDir, targetDir, prune: true, dryRun: true });

    assert.deepEqual(plan.toCreate, ['alpha']);
    assert.deepEqual(plan.dangling, ['stale-name']);
    assert.deepEqual(readdirSync(targetDir).sort(), ['stale-name']);
    assert.equal(existsSync(path.join(targetDir, 'alpha')), false);
    assert.ok(lstatSync(path.join(targetDir, 'stale-name')).isSymbolicLink());
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('syncSkills leaves a real (non-linked) directory occupying a skill name alone', () => {
  const { root, sourceDir, targetDir } = makeTempSkillsDirs();
  try {
    mkdirSync(path.join(sourceDir, 'alpha'));
    mkdirSync(path.join(targetDir, 'alpha'));

    const plan = syncSkills({ sourceDir, targetDir });

    assert.deepEqual(plan.occupied, ['alpha']);
    assert.equal(lstatSync(path.join(targetDir, 'alpha')).isSymbolicLink(), false);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
