import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { builtInSteps } from '../../.claude/skills/seed/scripts/gate/run-gate.mjs';

const repoRoot = path.resolve(import.meta.dirname, '..', '..');
const DOCS = [
  path.join('.claude', 'rules', 'seedling.md'),
  path.join('.claude', 'skills', 'seed', 'docs', 'quality-gate-hooks.md'),
];

// The docs name each built-in check by its command, not by the step's `name` field.
const EXPECTED_MENTION = {
  'issue frontmatter': 'seed.mjs validate',
  'memory log': 'seed.mjs validate-memory',
};

test('the built-in checks are the issue frontmatter and memory log checks', () => {
  assert.deepEqual(
    builtInSteps().map((step) => step.name),
    Object.keys(EXPECTED_MENTION),
  );
});

test('the rules file and the quality gate doc name every built-in check', () => {
  for (const doc of DOCS) {
    const text = readFileSync(path.join(repoRoot, doc), 'utf8');
    for (const mention of Object.values(EXPECTED_MENTION)) {
      assert.ok(text.includes(mention), `${doc} is missing '${mention}'`);
    }
    assert.ok(
      !text.includes('`seed.mjs check-bundle` —'),
      `${doc} still lists check-bundle as built in`,
    );
  }
});
