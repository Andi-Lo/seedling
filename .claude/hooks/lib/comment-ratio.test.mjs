import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { planCommentRatioGate } from './comment-ratio.mjs';

const CONFIG = { minRunLines: 6, ratio: 3, exemptFiles: [] };

function walkMjs(dir, out = []) {
  for (const entry of readdirSync(dir)) {
    const path = join(dir, entry);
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

test('passes force-resolver.mjs real comment run over createForceResolver', () => {
  const content = readFileSync('scripts/lib/force-resolver.mjs', 'utf8');
  const plan = planCommentRatioGate('scripts/lib/force-resolver.mjs', content, CONFIG);
  assert.equal(plan.block, false);
});

test('passes dist-manifest.mjs real header comment run', () => {
  // Isolate the header run itself: the file also has a later, unrelated comment
  // run (over a `stub:` entry's template-literal value) that the line scanner
  // under-counts, as documented in comment-ratio.mjs's own sweep test below --
  // scoring the whole file here would conflate the two.
  const lines = readFileSync('scripts/lib/dist-manifest.mjs', 'utf8').split('\n');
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

test('scores a *.test.mjs file under the same rule, no exemption', () => {
  const essay = Array.from({ length: 12 }, (_, i) => `// line ${i}`).join('\n');
  // The header and the essay are separated by a code line, so they're two
  // distinct runs -- otherwise the header's first-run exemption would swallow
  // the essay too (blank lines don't break a run).
  const content = `// ownership header\nimport {} from 'x';\n\n${essay}\nconst x = 1;\n`;
  const plan = planCommentRatioGate('lib/thing.test.mjs', content, CONFIG);
  assert.equal(plan.block, true);
});

test('sweep: every .mjs under .claude/ and .seed/scripts/, plus the 78e382f blob', () => {
  const files = [...walkMjs('.claude'), ...walkMjs('.seed/scripts')];
  const blocked = [];
  for (const filePath of files) {
    const content = readFileSync(filePath, 'utf8');
    const plan = planCommentRatioGate(filePath, content, CONFIG);
    if (plan.block) blocked.push({ filePath, reason: plan.reason });
  }

  // Each of these is a real why-comment run sitting over a genuinely short statement (a
  // regex/const declaration, no brace block to extend the denominator) -- the essay shape,
  // not a false positive from the brace-balanced-block fix:
  //   - apply-fixes.mjs:27-37    11 over 3  -- comment over two regex consts
  //   - seed-close.mjs (lib):86-98  13 over 2  -- comment over the cruft-denylist consts
  //   - seed-memory-validate.mjs:127-141  15 over 3  -- comment over the guardrail consts
  //   - seed-tracker.mjs:483-497  15 over 2  -- comment over the ticket-path-pattern consts
  //   - seed-close.mjs (script):96-104  9 over 2  -- comment over the two guard-call lines
  const expectedBlocked = [
    '.claude/skills/skill-reviewer-and-enhancer/scripts/apply-fixes.mjs',
    '.seed/scripts/lib/seed-close.mjs',
    '.seed/scripts/lib/seed-memory-validate.mjs',
    '.seed/scripts/lib/seed-tracker.mjs',
    '.seed/scripts/seed-close.mjs',
  ].sort();
  assert.deepEqual(blocked.map((b) => b.filePath.replace(/\\/g, '/')).sort(), expectedBlocked);

  const blob = readEssayBlob();
  const essayPlan = planCommentRatioGate(
    '.claude/hooks/lib/quality-gate-executor.mjs',
    blob,
    CONFIG,
  );
  assert.equal(essayPlan.block, true);
});
