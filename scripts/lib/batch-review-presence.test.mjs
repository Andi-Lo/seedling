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

const CODE_REVIEW = '.claude/skills/seed/reference/review.md';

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
  const body = read('.claude/skills/seed/reference/review.md');
  assert.match(body, /architecture document/i);
  assert.match(body, /resolved architecture document path or explicit absence/);
  assert.match(body, /## Built/);
  assert.match(body, /seed\.mjs check-structure/);
  assert.match(body, /every unresolved structural warning.*blocking/i);
});

test('review sub-agents get pointers to codebase-design and code-comments, never pasted text', () => {
  const body = requireSection(CODE_REVIEW, '### 5\\. Spawn every axis, in parallel');
  assert.match(body, /codebase-design\.md/);
  assert.match(body, /code-comments\.md/);
  assert.doesNotMatch(read(CODE_REVIEW), /pasted in full|full content of `skills\/code-/);
});

test('the testing method says when property-based tests fit', () => {
  const body = requireSection(
    '.claude/skills/seed/reference/testing.md',
    '### Property-based tests',
  );
  for (const fit of [/parser/, /frontmatter/, /invariant/]) {
    assert.match(body, fit);
  }
});

test('a Correctness reproducer waits outside the gate, marked so the runner reports it without failing', () => {
  const body = read('.claude/skills/seed/reference/review.md');
  assert.match(body, /without failing the run/);
  assert.match(body, /`\{ todo \}` in `node:test`/);
  assert.match(body, /`xfail` in pytest/);
  assert.match(body, /quote.*failing output/i);
});

test('the review reads each Issue ledger entry: its Built section plus later commits carrying its trailer', () => {
  const body = requireSection(CODE_REVIEW, '### 3\\. Identify the spec source');
  assert.match(body, /## Built/);
  assert.match(body, /later commits carrying its `Ticket:` trailer/);
});

const FIX = '.claude/skills/seed/reference/fix.md';

test('/fix removes a review reproducer marker as its RED step', () => {
  const body = requireSection(FIX, '## 4 — Failing test \\(RED\\)');
  assert.match(body, /review reproducer/);
  assert.match(body, /remov(e|ing) (its|the) marker/);
});

test('/fix states a post-close fix in Built terms in its commit body', () => {
  const body = requireSection(FIX, '## 6 — Verify and commit');
  assert.match(body, /post-close/);
  assert.match(body, /commit body/);
  assert.match(body, /Built terms/);
});
