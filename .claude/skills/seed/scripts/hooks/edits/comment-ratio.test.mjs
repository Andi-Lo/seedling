/* eslint-disable */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { planCommentRatioGate } from './comment-ratio.mjs';

const CONFIG = { minRunLines: 6, ratio: 3, exemptFiles: [] };

const FOREIGN_CODE_DIRS = new Set(['node_modules', join('.claude', 'worktrees')]);

function walkMjs(dir, out = []) {
  for (const entry of readdirSync(dir)) {
    const path = join(dir, entry);
    if (FOREIGN_CODE_DIRS.has(entry) || FOREIGN_CODE_DIRS.has(path)) continue;
    if (statSync(path).isDirectory()) walkMjs(path, out);
    else if (path.endsWith('.mjs')) out.push(path);
  }
  return out;
}

function readEssayBlob() {
  return execFileSync('git', [
    'show',
    '78e382f:.claude/hooks/lib/quality-gate-executor.mjs',
  ]).toString();
}

test('blocks the 78e382f essay shape (13-line comment over a one-line export)', () => {
  const blob = readEssayBlob();
  const plan = planCommentRatioGate('.claude/hooks/lib/quality-gate-executor.mjs', blob, CONFIG);
  assert.equal(plan.block, true);
  assert.match(plan.reason, /DEFAULT_STEP_TIMEOUT_MS|13-26|13-25/);
});

// f97cf18 is the last commit holding these modules.
const readRetiredBlob = (file) => execFileSync('git', ['show', `f97cf18:${file}`]).toString();

test('passes force-resolver.mjs real comment run over createForceResolver', () => {
  const content = readRetiredBlob('scripts/lib/force-resolver.mjs');
  const plan = planCommentRatioGate('scripts/lib/force-resolver.mjs', content, CONFIG);
  assert.equal(plan.block, false);
});

test('passes dist-manifest.mjs real header comment run', () => {
  // Only the header run is under test: the file's later template-literal comment is the accepted
  // string blind spot, not this case.
  const lines = readRetiredBlob('scripts/lib/dist-manifest.mjs').split('\n');
  const headerEnd = lines.findIndex((line, i) => i > 0 && !/^\s*(\/\/|\/\*|\*)/.test(line));
  const header = `${lines.slice(0, headerEnd).join('\n')}\nexport const x = 1;\n`;
  const plan = planCommentRatioGate('scripts/lib/dist-manifest.mjs', header, CONFIG);
  assert.equal(plan.block, false);
});

test('passes a first-block ownership header alone', () => {
  const content =
    "// Seedling's, overwritten on every apply -- local edits are lost.\nexport const x = 1;\n";
  const plan = planCommentRatioGate('lib/thing.mjs', content, CONFIG);
  assert.equal(plan.block, false);
});

test('passes a file listed in config.exemptFiles even with a disproportionate run', () => {
  const lines = Array.from({ length: 10 }, (_, i) => `// comment ${i}`).join('\n');
  const content = `${lines}\nconst x = 1;\n`;
  const plan = planCommentRatioGate('lib/exempt.mjs', content, {
    ...CONFIG,
    exemptFiles: ['lib/exempt.mjs'],
  });
  assert.equal(plan.block, false);
});

test('passes a non-.mjs/.js file unconditionally regardless of content', () => {
  const lines = Array.from({ length: 20 }, (_, i) => `// comment ${i}`).join('\n');
  const content = `${lines}\nconst x = 1;\n`;
  const plan = planCommentRatioGate('docs/notes.md', content, CONFIG);
  assert.equal(plan.block, false);
});

test('matches an exemptFiles entry against the absolute path Claude Code supplies', () => {
  const content = [
    '// header',
    'const a = 1;',
    '',
    ...Array(13).fill('// essay'),
    'export const X = 1;',
  ].join('\n');
  const config = { ...CONFIG, exemptFiles: ['lib/exempt.mjs'] };
  assert.equal(planCommentRatioGate('C:\\repo\\lib\\exempt.mjs', content, config).block, false);
  assert.equal(planCommentRatioGate('/home/u/repo/lib/exempt.mjs', content, config).block, false);
  assert.equal(planCommentRatioGate('/home/u/repo/lib/notexempt.mjs', content, config).block, true);
});

test('scores a *.test.mjs file under the same rule, no exemption', () => {
  const essay = Array.from({ length: 12 }, (_, i) => `// line ${i}`).join('\n');
  // The header and the essay are separated by a code line, so they're two
  // distinct runs -- otherwise the header's first-run exemption would swallow
  // the essay too (blank lines don't break a run).
  const content = `// ownership header\nimport {} from 'x';\n\n${essay}\nconst x = 1;\n`;
  const plan = planCommentRatioGate('lib/thing.test.mjs', content, CONFIG);
  assert.equal(plan.block, true);
});

test('sweep: every .mjs under .claude/, plus the 78e382f blob', () => {
  const files = walkMjs('.claude');
  const blocked = [];
  for (const filePath of files) {
    const content = readFileSync(filePath, 'utf8');
    const plan = planCommentRatioGate(filePath, content, CONFIG);
    if (plan.block) blocked.push({ filePath, reason: plan.reason });
  }

  // The tracked tree is expected to be clean of comment-ratio violations.
  const expectedBlocked = [];
  assert.deepEqual(blocked.map((b) => b.filePath.replace(/\\/g, '/')).sort(), expectedBlocked);

  const blob = readEssayBlob();
  const essayPlan = planCommentRatioGate(
    '.claude/hooks/lib/quality-gate-executor.mjs',
    blob,
    CONFIG,
  );
  assert.equal(essayPlan.block, true);
});
