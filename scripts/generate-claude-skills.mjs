// Regenerates .claude/skills/ as an exact mirror of skills/ so Claude Code sessions working
// on this repo — main checkout or worktree — can discover the Skills it ships (Claude Code
// only looks at .claude/skills/, never skills/). See docs/adr/0004-seedling-owns-skill-content.md
// for why this is a committed copy rather than a symlink or a step run at setup time: only a
// committed copy serves cloud/ephemeral sessions, which have no local filesystem to symlink
// from and no guarantee any given setup step already ran.
//
// skills/ is the only place a Skill is hand-edited. Run this script again after any change
// under skills/ — scripts/lib/skills-mirror.test.mjs fails the build if the two trees drift.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { mirrorSkillsDir } from './lib/skills-mirror.mjs';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sourceDir = path.join(repoRoot, 'skills');
const targetDir = path.join(repoRoot, '.claude', 'skills');

const files = mirrorSkillsDir(sourceDir, targetDir);
console.log(`Regenerated .claude/skills/: ${files.length} file(s) mirrored from skills/.`);
