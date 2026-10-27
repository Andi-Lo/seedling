// Seedling's, overwritten on every apply -- local edits are lost. Project changes go to CLAUDE.md.
// Contract check for the shipped Skill set: catches the three ways a harness-coupled Skill
// (see CONTEXT.md) can drift from the harness it describes without anyone noticing until a
// session hits the dangling reference — a path a Skill points at that no longer exists, a
// `Status:` value outside the tracker's vocabulary, and a `/skill` invocation that doesn't
// resolve to a Skill this repo actually ships. See .seed/agents/docs/issue-tracker.md for the
// tracker conventions these Skills defer to, and .seed/issues/harness-hardening/issues/03-*
// for why this exists.
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import path from 'node:path';
import { listFilesRecursive } from './dist-build.mjs';

// Mirrors the tracker's VALID_STATUSES; ticket-path-parity.test.mjs fails when they drift.
export const VALID_STATUSES = [
  'needs-triage',
  'needs-info',
  'ready-for-agent',
  'ready-for-human',
  'wontfix',
  'done',
  'resolved',
  'superseded',
  'claimed',
];

// Slash-tokens that read like a Skill invocation but aren't one — a URL route, an OS temp
// path, a settings file. Extend this list rather than loosen the pattern that finds them.
const KNOWN_NON_SKILL_TOKENS = new Set(['clear', 'compact', 'tmp', 'settings']);

// seedling's own repo keeps Skills at <repo>/skills; a consumer only ever has
// <repo>/.claude/skills, from the `directories` manifest tier's `to:` (see
// scripts/lib/dist-manifest.mjs). Prefer the former and fall back to the latter so callers work
// unmodified in both layouts instead of ENOENT-ing in every consumer project.
export function resolveRealSkillsDir(repoRoot) {
  const ownRepoLayout = path.join(repoRoot, 'skills');
  if (existsSync(ownRepoLayout)) return ownRepoLayout;
  return path.join(repoRoot, '.claude', 'skills');
}

function listShippedSkillNames(skillsDir) {
  return readdirSync(skillsDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name);
}

// A Skill is "harness-coupled" (see CONTEXT.md) when it reads or writes something seedling
// defines — .seed/ paths (Harness docs at .seed/agents/docs/ included, per ADR 0009), or the
// Status: vocabulary. Only those can drift out of agreement with the harness; a Skill that
// merely ships alongside it (tdd, clean-code) has no contract with seedling to violate, so its
// own example paths and placeholders are exempt.
const HARNESS_COUPLING_PATTERN = /\.seed\/|Status:/;

function isHarnessCoupled(skillDir) {
  return listFilesRecursive(skillDir)
    .filter((f) => f.endsWith('.md'))
    .some((f) => HARNESS_COUPLING_PATTERN.test(readFileSync(path.join(skillDir, f), 'utf8')));
}

function findDeadPaths(content, fileDir) {
  const violations = [];
  const linkPattern = /\[[^\]]*\]\(([^)]+)\)/g;
  for (const match of content.matchAll(linkPattern)) {
    const target = match[1].split('#')[0].trim();
    if (target === '') continue;
    if (/^[a-z][a-z0-9+.-]*:/i.test(target)) continue; // scheme:// URL, mailto:, etc.
    if (path.isAbsolute(target)) continue; // OS-absolute path, not repo-relative
    if (!/[./]/.test(target)) continue; // prose placeholder like "link", not a path
    const resolved = path.resolve(fileDir, target);
    if (!existsSync(resolved)) {
      violations.push({ type: 'dead-path', detail: target });
    }
  }
  return violations;
}

function findInvalidStatuses(content) {
  const violations = [];
  const statusPattern = /(?:^|\*\*)Status:\*{0,2}\s*([A-Za-z-]+)/gm;
  for (const match of content.matchAll(statusPattern)) {
    const value = match[1];
    if (!VALID_STATUSES.includes(value)) {
      violations.push({ type: 'invalid-status', detail: value });
    }
  }
  return violations;
}

function findDanglingSkillRefs(content, shippedNames) {
  const violations = [];
  const refPattern = /`\/([a-z][a-z0-9-]*)`/g;
  for (const match of content.matchAll(refPattern)) {
    const name = match[1];
    if (KNOWN_NON_SKILL_TOKENS.has(name)) continue;
    if (!shippedNames.includes(name)) {
      violations.push({ type: 'dangling-skill-ref', detail: `/${name}` });
    }
  }
  return violations;
}

/**
 * Checks every Markdown file under skillsDir against the three failure modes a
 * harness-coupled Skill can drift into: a relative link to a path that doesn't exist, a
 * `Status:` value outside the tracker's vocabulary, and a `` `/skill` `` reference that
 * doesn't resolve to a directory under skillsDir. Returns a flat list of violations, each
 * `{ type, file, detail }`, empty when the Skill set is clean.
 */
export function checkSkillsContract(skillsDir) {
  const shippedNames = listShippedSkillNames(skillsDir);
  const coupledNames = new Set(
    shippedNames.filter((name) => isHarnessCoupled(path.join(skillsDir, name))),
  );
  const violations = [];

  for (const relativePath of listFilesRecursive(skillsDir)) {
    if (!relativePath.endsWith('.md')) continue;
    const skillName = relativePath.split(/[\\/]/)[0];
    if (!coupledNames.has(skillName)) continue;

    const fullPath = path.join(skillsDir, relativePath);
    const content = readFileSync(fullPath, 'utf8');
    const fileDir = path.dirname(fullPath);

    for (const violation of [
      ...findDeadPaths(content, fileDir),
      ...findInvalidStatuses(content),
      ...findDanglingSkillRefs(content, shippedNames),
    ]) {
      violations.push({ ...violation, file: relativePath.replace(/\\/g, '/') });
    }
  }

  return violations;
}
