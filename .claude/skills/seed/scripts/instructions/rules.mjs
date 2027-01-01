/* eslint-disable */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

export const INSTRUCTION_SOURCE = path.join(
  import.meta.dirname,
  '..',
  '..',
  'docs',
  'instructions.md',
);
// One literal, so `seedling sync` can rewrite it in another host's copy of this file.
export const CLAUDE_RULES_PATH = '.claude/rules/seedling.md';

export const GOOGLE_RULES_FRONTMATTER = `---
trigger: always_on
description: "Seedling workflow, issue tracker, findings, docs, quality gate, and writing rules."
---

`;

const GENERATED_NOTE =
  '<!-- Generated from .claude/skills/seed/docs/instructions.md by `seed.mjs rules`. Edit the source, not this file. -->';

// The source carries nothing Claude-specific, so the rules file is the source under a note.
export function renderRules(source, { frontmatter = '' } = {}) {
  return `${frontmatter}${GENERATED_NOTE}\n\n${source.trim()}\n`;
}

export function writeClaudeRules(root, source = readFileSync(INSTRUCTION_SOURCE, 'utf8')) {
  const target = path.join(root, CLAUDE_RULES_PATH);
  const frontmatter = CLAUDE_RULES_PATH.startsWith('.agents/') ? GOOGLE_RULES_FRONTMATTER : '';
  mkdirSync(path.dirname(target), { recursive: true });
  writeFileSync(target, renderRules(source, { frontmatter }));
  return target;
}
