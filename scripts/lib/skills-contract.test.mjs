import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, cpSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { checkSkillsContract, resolveRealSkillsDir } from './skills-contract.mjs';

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

test('a Skill linking only to a Harness doc under .seed/agents/docs/ still classifies as harness-coupled', () => {
  const violations = withTempSkillsDir((dir) => {
    makeSkill(dir, 'coupled', {
      'SKILL.md':
        '---\nname: coupled\n---\n\nSee `.seed/agents/docs/issue-tracker.md` and [gone](./nowhere.md).',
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

test('the shipped scripts/check-skills-contract.mjs entry point runs against the consumer .claude/skills layout instead of crashing', () => {
  // Reproduces a consumer project: dist-manifest.mjs's `directories` tier lands Skills at
  // .claude/skills, and this repo's own scripts/ tree ships verbatim (MANIFEST.copy) -- there is
  // never a top-level skills/ in a consumer checkout. Copies the real shipped files so this test
  // exercises the actual entry point the Stop-gate invokes, not a reimplementation of it.
  const repoRoot = path.resolve(import.meta.dirname, '..', '..');
  const tmpRepo = mkdtempSync(path.join(tmpdir(), 'check-skills-contract-consumer-'));
  try {
    cpSync(
      path.join(repoRoot, 'scripts', 'check-skills-contract.mjs'),
      path.join(tmpRepo, 'scripts', 'check-skills-contract.mjs'),
    );
    cpSync(path.join(repoRoot, 'scripts', 'lib'), path.join(tmpRepo, 'scripts', 'lib'), {
      recursive: true,
    });
    cpSync(
      path.join(repoRoot, '.seed', 'scripts', 'lib'),
      path.join(tmpRepo, '.seed', 'scripts', 'lib'),
      { recursive: true },
    );
    makeSkill(path.join(tmpRepo, '.claude', 'skills'), 'coupled', {
      'SKILL.md': '---\nname: coupled\n---\n\nUses `.seed/`.\n',
    });

    const output = execFileSync(
      'node',
      [path.join(tmpRepo, 'scripts', 'check-skills-contract.mjs')],
      {
        cwd: tmpRepo,
        encoding: 'utf8',
      },
    );
    assert.match(output, /Skills contract check passed/);
  } finally {
    rmSync(tmpRepo, { recursive: true, force: true });
  }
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
