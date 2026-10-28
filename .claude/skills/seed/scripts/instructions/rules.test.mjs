/* eslint-disable */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import {
  CLAUDE_RULES_PATH,
  INSTRUCTION_SOURCE,
  renderClaudeRules,
  writeClaudeRules,
} from './rules.mjs';

const source = readFileSync(INSTRUCTION_SOURCE, 'utf8');

test('the instruction source carries the pointer, tracker, findings rule, doc pairing, and writing rules', () => {
  assert.match(source, /`\/seed <command>`/);
  assert.match(source, /\.seed\/issues\/<feature-slug>\//);
  assert.match(source, /would this problem still exist if this Issue had never been written/);
  assert.match(source, /docs\/agents\/<name>\.md/);
  assert.match(source, /## Writing/);
  assert.match(source, /code comment/);
});

test('the instruction source names no Claude-specific surface, so a second instruction file can share it', () => {
  assert.doesNotMatch(source, /CLAUDE\.md|\.claude\/rules|Claude Code/);
});

test('the Claude rules file is the source under a generated-file note', () => {
  const rendered = renderClaudeRules(source);
  assert.match(rendered, /^<!-- Generated from .*instructions\.md/);
  assert.ok(rendered.endsWith(`${source.trim()}\n`));
});

test('writeClaudeRules writes .claude/rules/seedling.md under the given root', () => {
  const root = mkdtempSync(path.join(tmpdir(), 'seed-rules-'));
  try {
    writeClaudeRules(root, '# Rules\n');
    assert.equal(
      readFileSync(path.join(root, CLAUDE_RULES_PATH), 'utf8'),
      renderClaudeRules('# Rules\n'),
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
