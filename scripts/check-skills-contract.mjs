// Seedling's, overwritten on every apply -- local edits are lost. Project changes go to CLAUDE.md.
// Stop-gate step: fails the turn when a shipped Skill under skills/ drifts from the harness
// it describes. See scripts/lib/skills-contract.mjs for the three checks and why they exist.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkSkillsContract, resolveRealSkillsDir } from './lib/skills-contract.mjs';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const skillsDir = resolveRealSkillsDir(repoRoot);

const violations = checkSkillsContract(skillsDir);

if (violations.length === 0) {
  console.log(`Skills contract check passed.`);
  process.exit(0);
}

console.error(`Skills contract check failed (${violations.length} violation(s)):`);
for (const { type, file, detail } of violations) {
  console.error(`  ${file}: [${type}] ${detail}`);
}
process.exit(1);
