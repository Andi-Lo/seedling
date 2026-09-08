import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { GATE_STEPS } from '../../.claude/hooks/lib/quality-gate-steps.mjs';

const repoRoot = path.resolve(import.meta.dirname, '..', '..');
const seedlingRulesPath = path.join(repoRoot, '.claude', 'rules', 'seedling.md');

// seedling.md's prose names each gate step by its command/script, not by GATE_STEPS' own
// `name` field, so this maps each step to the substring its "Code quality gates" section
// should contain -- forcing an intentional doc update whenever a step is added or renamed.
const EXPECTED_MENTION = {
  lint: 'npm run lint',
  'issue frontmatter': 'seed-validate-issues.mjs',
  'memory log': 'seed-validate-memory.mjs',
  'skills contract': 'Skill-set contract check',
  'test:scripts': 'npm run test:scripts',
};

test("seedling.md's Code quality gates section names every Stop gate step", () => {
  const seedlingRules = readFileSync(seedlingRulesPath, 'utf8');
  for (const step of GATE_STEPS) {
    const mention = EXPECTED_MENTION[step.name];
    assert.ok(
      mention,
      `GATE_STEPS has a step named '${step.name}' with no entry in this test's EXPECTED_MENTION map -- ` +
        `add one, and update .claude/rules/seedling.md's "Code quality gates" section to name it`,
    );
    assert.ok(
      seedlingRules.includes(mention),
      `.claude/rules/seedling.md's "Code quality gates" section is missing '${mention}' (the '${step.name}' Stop gate step)`,
    );
  }
});
