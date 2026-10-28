// Maintainer-side guard: seedling's own .claude/rules/seedling.md is the generated output of the
// bundle's instruction source. Regenerate with `node .claude/skills/seed/scripts/seed.mjs rules`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import {
  INSTRUCTION_SOURCE,
  renderClaudeRules,
} from '../../.claude/skills/seed/scripts/instructions/rules.mjs';

const repoRoot = path.resolve(import.meta.dirname, '..', '..');

test('.claude/rules/seedling.md matches its instruction source', () => {
  assert.equal(
    readFileSync(path.join(repoRoot, '.claude', 'rules', 'seedling.md'), 'utf8'),
    renderClaudeRules(readFileSync(INSTRUCTION_SOURCE, 'utf8')),
    'the rules file has drifted from .claude/skills/seed/docs/instructions.md — run `seed.mjs rules`',
  );
});
