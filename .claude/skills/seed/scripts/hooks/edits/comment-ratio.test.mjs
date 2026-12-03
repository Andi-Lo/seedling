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

const TS_EXTENSIONS = ['ts', 'tsx', 'mts', 'cts'];

function lineComments(count) {
  return Array.from({ length: count }, (_, i) => `// explanation line ${i}`).join('\n');
}

function blockComment(count) {
  const body = Array.from({ length: count - 2 }, (_, i) => ` * explanation line ${i}`);
  return ['/**', ...body, ' */'].join('\n');
}

// The ownership header and the run under test are two runs, since the first run is exempt.
function withHeader(run, code) {
  return `// header\nimport {} from 'x';\n\n${run}\n${code}\n`;
}

test('an essay over a one-line export blocks in every TypeScript extension with the .js reason shape', () => {
  const content = withHeader(lineComments(13), 'export const x: number = 1;');
  for (const extension of ['js', ...TS_EXTENSIONS]) {
    const plan = planCommentRatioGate(`lib/essay.${extension}`, content, CONFIG);
    assert.equal(plan.block, true, extension);
    assert.match(plan.reason, /^lib\/essay\.\w+:4-16: 13 comment lines over 1 lines of code$/);
  }
});

test('a JSDoc block over a typed function scores the function body as its code', () => {
  const typed = [
    'export function f(a: { n: number }, b: string): Array<{ y: string }> {',
    '  const out: Array<{ y: string }> = [];',
    '  out.push({ y: b });',
    '  return out;',
    '}',
  ].join('\n');
  const untyped = [
    'export function f(a, b) {',
    '  const out = [];',
    '  out.push({ y: b });',
    '  return out;',
    '}',
  ].join('\n');
  for (const count of [7, 20]) {
    const ts = planCommentRatioGate('lib/f.ts', withHeader(blockComment(count), typed), CONFIG);
    const js = planCommentRatioGate('lib/f.js', withHeader(blockComment(count), untyped), CONFIG);
    assert.equal(ts.block, js.block, `${count} lines`);
    assert.equal(ts.block, count === 20);
  }
});

test('a comment above a decorator scores the decorated class as its code', () => {
  const decorated = [
    '@Component({',
    "  selector: 'x',",
    '})',
    'export class Foo {',
    '  y = 1;',
    '}',
  ].join('\n');
  const essay = planCommentRatioGate('lib/foo.ts', withHeader(lineComments(20), decorated), CONFIG);
  assert.equal(essay.block, true);
  assert.match(essay.reason, /20 comment lines over 6 lines of code/);
  const why = planCommentRatioGate('lib/foo.ts', withHeader(lineComments(7), decorated), CONFIG);
  assert.equal(why.block, false);
});

test('a comment above overload signatures scores the signatures and the implementation', () => {
  const overloaded = [
    'export function f(a: string): string;',
    'export function f(a: number): number;',
    'export function f(a: unknown): unknown {',
    '  return a;',
    '}',
  ].join('\n');
  const plan = planCommentRatioGate('lib/f.ts', withHeader(lineComments(16), overloaded), CONFIG);
  assert.equal(plan.block, true);
  assert.match(plan.reason, /16 comment lines over 5 lines of code/);
  const why = planCommentRatioGate('lib/f.ts', withHeader(lineComments(10), overloaded), CONFIG);
  assert.equal(why.block, false);
});

test('a block comment inside a type literal scores as the same comment inside an object literal', () => {
  const run = blockComment(10);
  const typeLiteral = withHeader(
    '',
    `export type Options = {\n${run}\n  retries: number;\n  delay: number;\n};`,
  );
  const objectLiteral = withHeader(
    '',
    `export const options = {\n${run}\n  retries: 1,\n  delay: 2,\n};`,
  );
  const ts = planCommentRatioGate('lib/options.ts', typeLiteral, CONFIG);
  const js = planCommentRatioGate('lib/options.js', objectLiteral, CONFIG);
  assert.equal(js.block, true);
  assert.equal(ts.block, js.block);
  assert.match(ts.reason, /10 comment lines over 3 lines of code/);
});

test('a JSX comment in a .tsx file is not a comment run over a one-line expression', () => {
  const jsxLines = (comment) =>
    `export const A = () => (\n  <div>\n${comment}\n    <Item />\n  </div>\n);`;
  const longJsxComment = ['    {/*', ...Array(8).fill('     * why this item is here'), '     */}'];
  const singleLines = Array(8).fill('    {/* why this item is here */}');
  for (const comment of [longJsxComment.join('\n'), singleLines.join('\n')]) {
    const plan = planCommentRatioGate('ui/a.tsx', withHeader('', jsxLines(comment)), CONFIG);
    assert.equal(plan.block, false);
  }
});

test('a // essay in a .tsx file still blocks', () => {
  const content = withHeader(lineComments(13), 'export const A = () => <div />;');
  assert.equal(planCommentRatioGate('ui/a.tsx', content, CONFIG).block, true);
});

test('a TypeScript file in exemptFiles is exempt, relative or absolute', () => {
  const content = withHeader(lineComments(13), 'export const x: number = 1;');
  const config = { ...CONFIG, exemptFiles: ['lib/essay.ts'] };
  assert.equal(planCommentRatioGate('lib/essay.ts', content, config).block, false);
  assert.equal(planCommentRatioGate('C:\\repo\\lib\\essay.ts', content, config).block, false);
  assert.equal(planCommentRatioGate('lib/other.ts', content, config).block, true);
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
