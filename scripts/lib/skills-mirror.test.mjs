import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { diffSkillsMirror, mirrorSkillsDir } from './skills-mirror.mjs';

function makeTempDirs() {
  const root = mkdtempSync(path.join(os.tmpdir(), 'skills-mirror-test-'));
  const sourceDir = path.join(root, 'skills');
  const targetDir = path.join(root, '.claude-skills');
  mkdirSync(sourceDir, { recursive: true });
  return { root, sourceDir, targetDir };
}

test('diffSkillsMirror reports a source file missing from the target', () => {
  const { root, sourceDir, targetDir } = makeTempDirs();
  try {
    writeFileSync(path.join(sourceDir, 'SKILL.md'), 'content');
    mkdirSync(targetDir, { recursive: true });

    assert.deepEqual(diffSkillsMirror(sourceDir, targetDir), {
      missing: ['SKILL.md'],
      extra: [],
      stale: [],
    });
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('diffSkillsMirror reports a target file the source no longer has', () => {
  const { root, sourceDir, targetDir } = makeTempDirs();
  try {
    mkdirSync(targetDir, { recursive: true });
    writeFileSync(path.join(targetDir, 'retired.md'), 'stale');

    assert.deepEqual(diffSkillsMirror(sourceDir, targetDir), {
      missing: [],
      extra: ['retired.md'],
      stale: [],
    });
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('diffSkillsMirror reports a file present in both whose content diverged', () => {
  const { root, sourceDir, targetDir } = makeTempDirs();
  try {
    writeFileSync(path.join(sourceDir, 'SKILL.md'), 'updated content');
    mkdirSync(targetDir, { recursive: true });
    writeFileSync(path.join(targetDir, 'SKILL.md'), 'old content');

    assert.deepEqual(diffSkillsMirror(sourceDir, targetDir), {
      missing: [],
      extra: [],
      stale: ['SKILL.md'],
    });
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('diffSkillsMirror reports no differences once mirrorSkillsDir has run', () => {
  const { root, sourceDir, targetDir } = makeTempDirs();
  try {
    mkdirSync(path.join(sourceDir, 'tdd', 'refs'), { recursive: true });
    writeFileSync(path.join(sourceDir, 'tdd', 'SKILL.md'), 'top-level');
    writeFileSync(path.join(sourceDir, 'tdd', 'refs', 'note.md'), 'nested');

    mirrorSkillsDir(sourceDir, targetDir);

    assert.deepEqual(diffSkillsMirror(sourceDir, targetDir), {
      missing: [],
      extra: [],
      stale: [],
    });
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('mirrorSkillsDir clears a stale target file that no longer exists in the source', () => {
  const { root, sourceDir, targetDir } = makeTempDirs();
  try {
    writeFileSync(path.join(sourceDir, 'kept.md'), 'kept');
    mkdirSync(targetDir, { recursive: true });
    writeFileSync(path.join(targetDir, 'retired.md'), 'stale');

    mirrorSkillsDir(sourceDir, targetDir);

    assert.deepEqual(diffSkillsMirror(sourceDir, targetDir), {
      missing: [],
      extra: [],
      stale: [],
    });
    assert.equal(readFileSync(path.join(targetDir, 'kept.md'), 'utf8'), 'kept');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('diffSkillsMirror ignores stray .DS_Store cruft under either tree', () => {
  const { root, sourceDir, targetDir } = makeTempDirs();
  try {
    writeFileSync(path.join(sourceDir, 'SKILL.md'), 'content');
    mkdirSync(path.join(targetDir, 'nested'), { recursive: true });
    writeFileSync(path.join(targetDir, 'SKILL.md'), 'content');
    // Finder cruft that git ignores: present in the target (the real-world case where a
    // macOS checkout fails the mirror check) and the source, at top level and nested.
    writeFileSync(path.join(sourceDir, '.DS_Store'), 'junk');
    writeFileSync(path.join(targetDir, '.DS_Store'), 'junk');
    writeFileSync(path.join(targetDir, 'nested', '.DS_Store'), 'junk');

    assert.deepEqual(diffSkillsMirror(sourceDir, targetDir), {
      missing: [],
      extra: [],
      stale: [],
    });
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

test('.claude/skills/ is an exact, up-to-date mirror of skills/', () => {
  const diff = diffSkillsMirror(
    path.join(repoRoot, 'skills'),
    path.join(repoRoot, '.claude', 'skills'),
  );
  assert.deepEqual(
    diff,
    { missing: [], extra: [], stale: [] },
    'run `npm run skills:sync` and commit the result — see docs/adr/0004-seedling-owns-skill-content.md',
  );
});

test('the mirror neither reports nor removes the Seed bundle directory', () => {
  const { root, sourceDir, targetDir } = makeTempDirs();
  try {
    writeFileSync(path.join(sourceDir, 'SKILL.md'), 'content');
    mkdirSync(path.join(targetDir, 'seed', 'scripts'), { recursive: true });
    writeFileSync(path.join(targetDir, 'seed', 'scripts', 'seed.mjs'), 'bundle');

    assert.deepEqual(diffSkillsMirror(sourceDir, targetDir).extra, []);
    mirrorSkillsDir(sourceDir, targetDir);
    assert.equal(
      readFileSync(path.join(targetDir, 'seed', 'scripts', 'seed.mjs'), 'utf8'),
      'bundle',
    );
    assert.deepEqual(diffSkillsMirror(sourceDir, targetDir), { missing: [], extra: [], stale: [] });
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
