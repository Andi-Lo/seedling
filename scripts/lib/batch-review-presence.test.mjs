import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// The Batch review's rules (batch-workflow spec, seam 3; ADR 0012's dated note), each anchored to
// the section an agent reads them in, so rewriting /code-review cannot drop one silently.
const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

function read(relativePath) {
  return readFileSync(path.join(repoRoot, relativePath), 'utf8');
}

function sectionBody(markdown, heading) {
  const match = new RegExp(`^${heading}$`, 'm').exec(markdown);
  if (!match) return null;
  const level = heading.match(/^#+/)[0].length;
  const rest = markdown.slice(match.index + match[0].length);
  const nextHeading = rest.search(new RegExp(`\\n#{1,${level}} `));
  return nextHeading === -1 ? rest : rest.slice(0, nextHeading);
}

function requireSection(file, heading) {
  const body = sectionBody(read(file), heading);
  assert.notEqual(body, null, `${file} has no "${heading}" section`);
  return body;
}

const CODE_REVIEW = 'skills/code-review/SKILL.md';

test('code-review names four axes and reports each separately', () => {
  const body = requireSection(CODE_REVIEW, '## Axes');
  for (const axis of ['Correctness', 'Spec', 'Standards', 'Architecture']) {
    assert.match(body, new RegExp(`\\*\\*${axis}\\*\\*`));
  }
  assert.match(requireSection(CODE_REVIEW, '### 7\\. Aggregate'), /own heading/);
});

test('every finding is blocking or advisory, and a blocking one carries its axis evidence', () => {
  const body = requireSection(CODE_REVIEW, '## Severity');
  assert.match(body, /\*\*Blocking\*\*/);
  assert.match(body, /\*\*Advisory\*\*/);
  for (const evidence of [
    /Correctness.*failing test/,
    /Spec.*quoted requirement/,
    /Architecture.*convention/,
    /Standards.*rule/,
  ]) {
    assert.match(body, evidence);
  }
  assert.match(body, /Code-comments findings are always blocking/);
});

test('each Spec and Architecture blocking candidate meets one refuting skeptic', () => {
  const body = requireSection(CODE_REVIEW, '### 6\\. Challenge blocking candidates');
  assert.match(body, /Spec or Architecture blocking finding/);
  assert.match(body, /one skeptic/);
  assert.match(body, /refute/);
  assert.match(body, /reproducer is its own proof/);
});

test('the Architecture brief reads the conventions, the Built sections, and the structural warnings', () => {
  const body = read('skills/code-review/references/architecture-axis.md');
  assert.match(body, /ARCHITECTURE\.md/);
  assert.match(body, /## Built/);
  assert.match(body, /npm run seed:check-structure/);
  assert.match(body, /every unresolved structural warning.*blocking/i);
});

test('review sub-agents get pointers to codebase-design and code-comments, never pasted text', () => {
  const body = requireSection(CODE_REVIEW, '### 5\\. Spawn every axis, in parallel');
  assert.match(body, /skills\/codebase-design\/SKILL\.md/);
  assert.match(body, /skills\/code-comments\/SKILL\.md/);
  assert.doesNotMatch(read(CODE_REVIEW), /pasted in full|full content of `skills\/code-/);
});

test('the tdd Skill says when property-based tests fit', () => {
  const body = requireSection('skills/tdd/tests.md', '## Property-based tests');
  for (const fit of [/parser/, /frontmatter/, /invariant/]) {
    assert.match(body, fit);
  }
});
