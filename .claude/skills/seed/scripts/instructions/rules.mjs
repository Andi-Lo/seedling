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
export const CLAUDE_RULES_PATH = path.join('.claude', 'rules', 'seedling.md');

const GENERATED_NOTE =
  '<!-- Generated from .claude/skills/seed/docs/instructions.md by `seed.mjs rules`. Edit the source, not this file. -->';

// The source carries nothing Claude-specific, so the rules file is the source under a note.
export function renderClaudeRules(source) {
  return `${GENERATED_NOTE}\n\n${source.trim()}\n`;
}

export function writeClaudeRules(root, source = readFileSync(INSTRUCTION_SOURCE, 'utf8')) {
  const target = path.join(root, CLAUDE_RULES_PATH);
  mkdirSync(path.dirname(target), { recursive: true });
  writeFileSync(target, renderClaudeRules(source));
  return target;
}
