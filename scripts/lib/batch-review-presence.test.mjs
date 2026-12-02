import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// The Batch review's rules (batch-workflow spec, seam 3; ADRs 0013 and 0014), each anchored to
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
const REVIEW_CORRECTNESS = '.claude/skills/seed/reference/review-correctness.md';
const REVIEW_ARCHITECTURE = '.claude/skills/seed/reference/review-architecture.md';
const REVIEW_STANDARDS = '.claude/skills/seed/reference/review-standards.md';
const REVIEW_FILES = [CODE_REVIEW, REVIEW_CORRECTNESS, REVIEW_STANDARDS, REVIEW_ARCHITECTURE];

test('the review names three axes, Correctness reads the spec, and each axis reports separately', () => {
  const body = requireSection(CODE_REVIEW, '## Axes');
  for (const axis of ['Correctness', 'Standards', 'Architecture']) {
    assert.match(body, new RegExp(`\\*\\*${axis}\\*\\*`));
  }
  assert.doesNotMatch(body, /\*\*Spec\*\*/);
  assert.match(body, /\*\*Correctness\*\* — does the code do what the spec and its Issues asked/);
  assert.match(requireSection(CODE_REVIEW, '### 8\\. Aggregate'), /own heading/);
});

const ARCHITECTURE_DECISION = '### 2\\. Architecture: on unless the diff changes no structure';

test('Architecture runs unless git shows no added, deleted or renamed path outside .seed/', () => {
  const body = requireSection(CODE_REVIEW, ARCHITECTURE_DECISION);
  assert.match(body, /once step 3 has collected the ledger/);
  assert.match(body, /`git diff --name-status --find-renames <fixed-point>\.\.\.HEAD`/);
  assert.match(body, /`A` \(added\), `D` \(deleted\) or `R` \(renamed or moved/);
  assert.match(body, /outside `\.seed\/`/);
  assert.match(body, /resolved architecture document.*structural whatever its status/);
  assert.match(body, /a small diff, a docs-only change or a single Issue is no reason to skip/);
  assert.doesNotMatch(body, /two or more Issues/);
  assert.match(requireSection(CODE_REVIEW, '## Axes'), /Runs unless step 2 skips it/);
});

test('the ledger opts the axis in, the argument forces it on, and the decision opens ## Architecture', () => {
  const body = requireSection(CODE_REVIEW, ARCHITECTURE_DECISION);
  assert.match(body, /argument `architecture`, or .*, runs the axis whatever the diff holds/);
  assert.match(
    body,
    /Built section or `Ticket:` commit body.*names a split, a move, a new export or a new seam/,
  );
  for (const line of [
    /`ran — <n> structural paths`/,
    /`ran — opted in: <Issue>: <quoted Built line>`/,
    /`ran — requested`/,
    /`skipped — no structural change: <the command> lists <n> paths, all M or T, or under \.seed\/`/,
  ]) {
    assert.match(body, line);
  }
  assert.match(
    requireSection(CODE_REVIEW, '### 8\\. Aggregate'),
    /`## Architecture` always appears: it opens with step 2's decision line/,
  );
});

const IDENTIFY_SPEC = '### 3\\. Identify the spec source';

test("the Architecture axis starts at the parent of an Effort's first Ticket commit, the other axes at the review's fixed point", () => {
  const body = requireSection(CODE_REVIEW, IDENTIFY_SPEC);
  assert.match(body, /Correctness and Standards read the review's fixed point/);
  assert.match(body, /`State: effort`/);
  assert.match(
    body,
    /first line of `git log --reverse --format=%h --grep='Ticket: \.seed\/issues\/<slug>\/'`/,
  );
  assert.match(body, /does not list it.*parent, `<sha>~1`/);
  assert.match(body, /first Batch/);
  assert.match(body, /`State: area`, or none, keeps the review's fixed point/);
  assert.match(body, /earliest of theirs/);
  assert.doesNotMatch(body, /\| head/);
});

test("the Architecture axis scopes its diff and commits to the Effort's Ticket-commit paths plus the review's own diff", () => {
  const body = requireSection(CODE_REVIEW, IDENTIFY_SPEC);
  assert.match(
    body,
    /`git log --name-only --format= --grep='Ticket: \.seed\/issues\/<slug>\/' <axis-fixed-point>\.\.HEAD`/,
  );
  assert.match(body, /plus the paths of the review's own diff/);
  assert.match(body, /union/);
  assert.match(body, /`git diff <axis-fixed-point>\.\.\.HEAD -- <paths>`/);
  assert.match(body, /`git log <axis-fixed-point>\.\.HEAD --oneline -- <paths>`/);
  assert.match(
    requireSection(CODE_REVIEW, '### 5\\. Spawn every axis, in parallel'),
    /Architecture sub-agent gets its own range's diff command, commit list and ledger/,
  );
});

test('the Architecture ledger holds every Issue of the Effort in its range, and a done Issue without a Ticket commit stops the review', () => {
  const body = requireSection(CODE_REVIEW, IDENTIFY_SPEC);
  assert.match(
    body,
    /ledger holds every Issue of the Feature with a `Ticket:` commit in `<axis-fixed-point>\.\.HEAD`, in close order/,
  );
  assert.match(body, /Every `done` Issue of the Feature needs a `Ticket:` commit/);
  assert.match(body, /Stop and name the first Issue that has none/);
});

test("the skip rule and the decision line follow the Architecture axis's own range", () => {
  const body = requireSection(CODE_REVIEW, ARCHITECTURE_DECISION);
  assert.match(body, /over the axis's own range/);
  assert.match(body, /on a later Batch the axis always runs/);
  assert.match(
    body,
    /`ran — Effort <slug> from <sha>, <n> structural paths`.*several Efforts lists their slugs/,
  );
});

test("over an Effort's range the change under review is the Effort, beside the verdicts", () => {
  const body = requireSection(CODE_REVIEW, '## Verdicts');
  assert.match(body, /the change under review is the Effort/);
  assert.match(
    body,
    /a module the Effort created gets a fix, and what predates the range gets an issue/,
  );
  assert.match(body, /carries the `Ticket:` trailer of the Issue whose Built section names it/);
});

test('/seed review feature <slug> [<sha>] runs the Architecture axis alone, refuses an Area without a SHA, and applies nothing', () => {
  const pin = requireSection(CODE_REVIEW, '### 1\\. Pin the fixed point');
  assert.match(pin, /`\/seed review feature <slug> \[<sha>\]` runs the Architecture axis alone/);
  assert.match(pin, /`ran — requested`/);
  assert.match(pin, /Correctness, Standards and the structural check do not run/);
  assert.match(pin, /gives verdicts and applies none/);
  const body = requireSection(CODE_REVIEW, IDENTIFY_SPEC);
  assert.match(body, /A `<sha>` replaces the derived fixed point/);
  assert.match(body, /Area, or has no `State:`.*refuse without a `<sha>`/);
  assert.match(
    requireSection(CODE_REVIEW, ARCHITECTURE_DECISION),
    /`feature <slug> \[<sha>\]`, runs the axis whatever the diff holds/,
  );
});

test("the Architecture brief reads the Effort's range and applies the deletion test to every module the Effort created", () => {
  const brief = requireSection(REVIEW_ARCHITECTURE, '# Architecture axis');
  assert.match(
    brief,
    /over an Effort, its whole history from the parent of its first `Ticket:` commit/,
  );
  assert.match(brief, /every module the Effort created, whichever Batch built it/);
});

test('the session runs the structural check and blocks on every unresolved warning', () => {
  const body = requireSection(CODE_REVIEW, '### 5\\. Spawn every axis, in parallel');
  assert.match(body, /the session runs `seed\.mjs check-structure` itself/);
  assert.match(body, /every unresolved warning is a \*\*blocking\*\*/i);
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
  for (const file of REVIEW_FILES) assert.doesNotMatch(read(file), /never acted on/);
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

test('an ADR decision line or a nested instruction-file rule can block an Architecture finding', () => {
  assert.match(
    requireSection(CODE_REVIEW, '## Severity'),
    /Architecture:.*the line of an ADR that states its decision, or a rule from a nested `AGENTS\.md` or `CLAUDE\.md`/,
  );
  const brief = requireSection(REVIEW_ARCHITECTURE, '# Architecture axis');
  assert.match(brief, /\.\.\/docs\/architecture-document\.md/);
  assert.match(brief, /\*\*The ADRs\*\*.*is blocking; quote the line of the ADR/);
  assert.match(brief, /\*\*The nested instruction files\*\*.*is blocking; quote the rule/);
});

test('the Architecture brief reads the conventions and the Built sections', () => {
  const brief = requireSection(REVIEW_ARCHITECTURE, '# Architecture axis');
  assert.match(brief, /architecture document's conventions/);
  assert.match(brief, /## Built/);
  assert.match(
    requireSection(CODE_REVIEW, '### 5\\. Spawn every axis, in parallel'),
    /resolved architecture document path or explicit absence/,
  );
});

test('review sub-agents get pointers to codebase-design and code-comments, never pasted text', () => {
  const body = requireSection(CODE_REVIEW, '### 5\\. Spawn every axis, in parallel');
  assert.match(body, /codebase-design\.md/);
  assert.match(body, /code-comments\.md/);
  for (const file of REVIEW_FILES) {
    assert.doesNotMatch(read(file), /pasted in full|full content of `skills\/code-/);
  }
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
  const brief = requireSection(REVIEW_CORRECTNESS, '# Correctness axis');
  assert.match(brief, /Write no files/);
  assert.match(brief, /propose a reproducer/);
  assert.match(brief, /path.*source.*failure you expect/);
  assert.match(brief, /\*\*blocking candidate\*\*/);
  for (const file of [CODE_REVIEW, REVIEW_CORRECTNESS]) {
    assert.doesNotMatch(read(file), /reproducer\.test|`\{ todo \}`|xfail/);
  }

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

test('/fix runs a blocking candidate reproducer before routing and drops the finding when it passes', () => {
  const body = requireSection(FIX, '## 1 — Investigate the root cause');
  assert.match(
    body,
    /\*\*A review's blocking candidate reproduces first\.\*\* Before routing or any receipt/,
  );
  assert.match(body, /add its proposed reproducer to the test file it names and run it/);
  assert.match(body, /A pass means no bug: remove the added test.*false positive/);
});

test('/fix takes a blocking candidate reproducer as its RED test', () => {
  const body = requireSection(FIX, '## 4 — Failing test \\(RED\\)');
  assert.match(body, /proposed reproducer step 1 added and saw fail/);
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
