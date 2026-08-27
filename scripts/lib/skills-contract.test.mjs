import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { checkSkillsContract } from './skills-contract.mjs';

// This file itself ships to consumers (see MANIFEST.copy). seedling's own repo keeps Skills at
// <repo>/skills; a consumer only has <repo>/.claude/skills, from the `directories` manifest
// tier's `to:`. Prefer the former (unchanged behavior here) and fall back to the latter so this
// test targets the right directory in both layouts instead of ENOENT-ing in every consumer.
function resolveRealSkillsDir(repoRoot) {
  const ownRepoLayout = path.join(repoRoot, 'skills');
  if (existsSync(ownRepoLayout)) return ownRepoLayout;
  return path.join(repoRoot, '.claude', 'skills');
}

function makeSkill(skillsDir, name, files) {
  const skillDir = path.join(skillsDir, name);
  mkdirSync(skillDir, { recursive: true });
  for (const [relativePath, content] of Object.entries(files)) {
    const filePath = path.join(skillDir, relativePath);
    mkdirSync(path.dirname(filePath), { recursive: true });
    writeFileSync(filePath, content);
  }
}

function withTempSkillsDir(build) {
  const dir = mkdtempSync(path.join(tmpdir(), 'skills-contract-'));
  try {
    build(dir);
    return checkSkillsContract(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test('real skills/ directory has no violations', () => {
  const repoRoot = path.resolve(import.meta.dirname, '..', '..');
  assert.deepEqual(checkSkillsContract(resolveRealSkillsDir(repoRoot)), []);
});

test('resolveRealSkillsDir falls back to .claude/skills when only the vendored consumer layout is present', () => {
  const repoRoot = mkdtempSync(path.join(tmpdir(), 'skills-contract-repo-'));
  try {
    const consumerSkillsDir = path.join(repoRoot, '.claude', 'skills');
    mkdirSync(consumerSkillsDir, { recursive: true });
    assert.equal(resolveRealSkillsDir(repoRoot), consumerSkillsDir);
  } finally {
    rmSync(repoRoot, { recursive: true, force: true });
  }
});

test('a Skill with no seedling reference is not checked at all', () => {
  const violations = withTempSkillsDir((dir) => {
    makeSkill(dir, 'plain', {
      'SKILL.md': '---\nname: plain\n---\n\nSee [gone](./nowhere.md) and `/nonexistent-skill`.',
    });
  });
  assert.deepEqual(violations, []);
});

test('flags a dead relative link in a harness-coupled Skill', () => {
  const violations = withTempSkillsDir((dir) => {
    makeSkill(dir, 'coupled', {
      'SKILL.md': '---\nname: coupled\n---\n\nSee `.seed/` and [gone](./nowhere.md).',
    });
  });
  assert.equal(violations.length, 1);
  assert.equal(violations[0].type, 'dead-path');
  assert.equal(violations[0].detail, './nowhere.md');
});

test('does not flag a relative link that resolves', () => {
  const violations = withTempSkillsDir((dir) => {
    makeSkill(dir, 'coupled', {
      'SKILL.md': '---\nname: coupled\n---\n\nSee `.seed/` and [here](./OTHER.md).',
      'OTHER.md': '# Other',
    });
  });
  assert.deepEqual(violations, []);
});

test('flags a Status: value outside the tracker vocabulary', () => {
  const violations = withTempSkillsDir((dir) => {
    makeSkill(dir, 'coupled', {
      'SKILL.md': '---\nname: coupled\n---\n\nUses `.seed/`.\n\n**Status:** bogus\n',
    });
  });
  assert.equal(violations.length, 1);
  assert.equal(violations[0].type, 'invalid-status');
  assert.equal(violations[0].detail, 'bogus');
});

test('does not flag a valid Status: value', () => {
  const violations = withTempSkillsDir((dir) => {
    makeSkill(dir, 'coupled', {
      'SKILL.md': '---\nname: coupled\n---\n\nUses `.seed/`.\n\n**Status:** ready-for-agent\n',
    });
  });
  assert.deepEqual(violations, []);
});

test('flags a /skill reference that does not resolve to a shipped Skill', () => {
  const violations = withTempSkillsDir((dir) => {
    makeSkill(dir, 'coupled', {
      'SKILL.md': '---\nname: coupled\n---\n\nUses `.seed/`. Run `/nonexistent-skill` first.',
    });
  });
  assert.equal(violations.length, 1);
  assert.equal(violations[0].type, 'dangling-skill-ref');
  assert.equal(violations[0].detail, '/nonexistent-skill');
});

test('does not flag a /skill reference that resolves to a shipped Skill', () => {
  const violations = withTempSkillsDir((dir) => {
    makeSkill(dir, 'coupled', {
      'SKILL.md': '---\nname: coupled\n---\n\nUses `.seed/`. Run `/other` first.',
    });
    makeSkill(dir, 'other', { 'SKILL.md': '---\nname: other\n---\n\nOther.' });
  });
  assert.deepEqual(violations, []);
});

test('does not flag known non-skill slash tokens', () => {
  const violations = withTempSkillsDir((dir) => {
    makeSkill(dir, 'coupled', {
      'SKILL.md':
        '---\nname: coupled\n---\n\nUses `.seed/`. Fall back to `/tmp`, run `/clear` or `/compact`, or hit the `/settings` route.',
    });
  });
  assert.deepEqual(violations, []);
});
