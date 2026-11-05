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

test('the review names three axes, Correctness reads the spec, and each axis reports separately', () => {
  const body = requireSection(CODE_REVIEW, '## Axes');
  for (const axis of ['Correctness', 'Standards', 'Architecture']) {
    assert.match(body, new RegExp(`\\*\\*${axis}\\*\\*`));
  }
  assert.doesNotMatch(body, /\*\*Spec\*\*/);
  assert.match(body, /\*\*Correctness\*\* — does the code do what the spec and its Issues asked/);
  assert.match(requireSection(CODE_REVIEW, '### 8\\. Aggregate'), /own heading/);
});

test('Architecture runs for a Batch of two or more Issues, and the session runs the structural check', () => {
  assert.match(
    requireSection(CODE_REVIEW, '### 2\\. Architecture: on when asked'),
    /two or more Issues/,
  );
  assert.match(
    requireSection(CODE_REVIEW, '### 5\\. Spawn every axis, in parallel'),
    /the session runs `seed\.mjs check-structure` itself/,
  );
  const batchReview = requireSection(
    '.claude/skills/seed/reference/implement.md',
    '## The Batch review',
  );
  assert.match(batchReview, /`architecture` argument when the Batch holds two or more Issues/);
  assert.doesNotMatch(batchReview, /`\/seed review <merge-base> architecture`/);
});

test('every finding gets one of four verdicts, fix by default, and leave only with evidence', () => {
  const body = requireSection(CODE_REVIEW, '## Verdicts');
  assert.match(body, /exactly one verdict, independent of its severity/);
  for (const verdict of ['fix', 'leave, because', 'ask', 'issue']) {
    assert.match(body, new RegExp(`\\*\\*${verdict}\\*\\*`));
  }
  for (const reason of ['false positive', 'conflicts', 'superseded', 'not worth it']) {
    assert.match(body, new RegExp(`_${reason}_`));
  }
  assert.match(body, /Nothing else is a reason/);
  assert.match(body, /_not worth it_ — baseline smells only/);
  assert.match(body, /\*\*The default is fix\.\*\*/);
  assert.match(body, /A blocking finding's verdict is always fix/);
  assert.match(body, /\*\*A Correctness suspicion without a reproducer is an ask\*\*/);
  assert.doesNotMatch(read(CODE_REVIEW), /never acted on/);
});

test('each axis proposes a change, and the verdict step follows the skeptics', () => {
  assert.match(
    requireSection(CODE_REVIEW, '### 5\\. Spawn every axis, in parallel'),
    /attach a proposed change/,
  );
  const markdown = read(CODE_REVIEW);
  const skeptics = markdown.indexOf('### 6. Challenge document-quoting findings');
  const verdicts = markdown.indexOf('### 7. Give every finding a verdict');
  const aggregate = markdown.indexOf('### 8. Aggregate');
  assert.ok(skeptics !== -1 && skeptics < verdicts && verdicts < aggregate);

  const body = requireSection(CODE_REVIEW, '### 7\\. Give every finding a verdict');
  assert.match(body, /\*\*Re-read\.\*\*/);
  assert.match(body, /\*\*Challenge every leave\.\*\*.*one skeptic/);
  assert.match(body, /`stands` or `overturned`/);
  assert.match(body, /\*\*Check the fixes against each other\.\*\*/);
  assert.match(body, /This step applies nothing/);
});

test('the report gives every finding its verdict and counts verdicts per axis', () => {
  const body = requireSection(CODE_REVIEW, '### 8\\. Aggregate');
  assert.match(body, /→ <verdict>/);
  assert.match(body, /count of each verdict/);
});

test('every finding is blocking or advisory, and a blocking one carries its axis evidence', () => {
  const body = requireSection(CODE_REVIEW, '## Severity');
  assert.match(body, /\*\*Blocking\*\*/);
  assert.match(body, /\*\*Advisory\*\*/);
  for (const evidence of [
    /Correctness.*proposed reproducer/,
    /Correctness.*quoted line from the spec or Issue/,
    /Architecture.*convention/,
    /Structural check.*warning line/,
    /Standards.*rule/,
  ]) {
    assert.match(body, evidence);
  }
  assert.match(body, /Code-comments findings are always blocking/);
});

test('each requirement-quoting Correctness and Architecture blocking candidate meets one refuting skeptic', () => {
  const body = requireSection(CODE_REVIEW, '### 6\\. Challenge document-quoting findings');
  assert.match(
    body,
    /Correctness finding that quotes a requirement, or an Architecture blocking finding/,
  );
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
  assert.match(body, /every unresolved warning is a \*\*blocking\*\*/i);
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

test('the Correctness axis writes no files and proposes each reproducer as a blocking candidate', () => {
  const brief = requireSection(CODE_REVIEW, '## Correctness axis');
  assert.match(brief, /Write no files/);
  assert.match(brief, /propose a reproducer/);
  assert.match(brief, /path.*source.*failure you expect/);
  assert.match(brief, /\*\*blocking candidate\*\*/);
  assert.doesNotMatch(read(CODE_REVIEW), /reproducer\.test|`\{ todo \}`|xfail/);

  const verdicts = requireSection(CODE_REVIEW, '## Verdicts');
  assert.match(
    verdicts,
    /\*\*A Correctness blocking candidate is a fix pending reproduction\.\*\*/,
  );
  assert.match(verdicts, /A pass means no bug.*_false positive_/);
});

test('the review reads each Issue ledger entry: its Built section plus later commits carrying its trailer', () => {
  const body = requireSection(CODE_REVIEW, '### 3\\. Identify the spec source');
  assert.match(body, /## Built/);
  assert.match(body, /later commits carrying its `Ticket:` trailer/);
});

const FIX = '.claude/skills/seed/reference/fix.md';

test('/fix writes a proposed reproducer as its RED step and drops the finding when it passes', () => {
  const body = requireSection(FIX, '## 4 — Failing test \\(RED\\)');
  assert.match(body, /proposed reproducer/);
  assert.match(body, /write that test at its path and run it/);
  assert.match(body, /If it passes, there is no bug.*false positive/);
  assert.match(
    requireSection('.claude/skills/seed/reference/implement.md', '## The Batch review'),
    /reproducer passes is dropped as a false positive, never a halt/,
  );
});

test('a /fix guardrail stop in a Batch review goes back to the review to decide on halting', () => {
  const body = requireSection(FIX, '## Guardrails — stop instead of grinding');
  assert.match(body, /the stop goes back to the Batch review, which decides whether it halts/);
  assert.match(body, /\)\. The stop is a Trackback for the Lesson sweep\./);
});

test('/fix states a post-close fix in Built terms in its commit body', () => {
  const body = requireSection(FIX, '## 6 — Verify and commit');
  assert.match(body, /post-close/);
  assert.match(body, /commit body/);
  assert.match(body, /Built terms/);
});
