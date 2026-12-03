import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// The Lesson sweep is the one judgment point for lessons inside a Batch, and it exists only as
// Skill text: a rewrite of /seed implement that drops it sends the Batch back to recording nothing.
// Each rule is anchored to the section an agent reads it in, like the /seed fix guardrail nudge in
// memory-nudge-presence.test.mjs, because the file names Trackbacks in several places.
const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

const IMPLEMENT = '.claude/skills/seed/reference/implement.md';
const FIX = '.claude/skills/seed/reference/fix.md';
const TRACKER = '.claude/skills/seed/docs/issue-tracker.md';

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
  assert.notEqual(
    body,
    null,
    `${file} has no "${heading}" section — if it was rewritten, re-place the rule rather than ` +
      'deleting this test',
  );
  return body;
}

test('/seed implement runs the Lesson sweep after the Batch review and before landing', () => {
  const markdown = read(IMPLEMENT);
  const review = markdown.indexOf('\n## The Batch review');
  const sweep = markdown.indexOf('\n## The Lesson sweep');
  const landing = markdown.indexOf('\n## Landing');
  assert.notEqual(sweep, -1, `${IMPLEMENT} has no "## The Lesson sweep" section`);
  assert.ok(
    review < sweep && sweep < landing,
    'the Lesson sweep must sit between review and landing',
  );
  assert.match(requireSection(IMPLEMENT, '## Landing'), /Lesson sweep done/);
});

test('the Lesson sweep gathers, recalls, judges, routes, and commits on its own', () => {
  const body = requireSection(IMPLEMENT, '## The Lesson sweep');
  assert.match(body, /`## Trackbacks` section/);
  assert.match(body, /`Trackbacks:` line/);
  assert.match(body, /halts/);
  assert.match(body, /`\(recalled\)`/);
  assert.match(body, /four-part test/);
  assert.match(body, /`\/seed remember`, only when .*`active` or `local`/);
  assert.match(body, /`CONTEXT\.md`.*ADR/);
  assert.match(body, /suggested Issue.*only once the user agrees/);
  assert.match(body, /whatever the memory state/);
  assert.match(body, /commit of their own/);
});

test('step 6 records Trackbacks as facts and weighs nothing', () => {
  const body = requireSection(IMPLEMENT, '## Each Issue');
  const step = /^6\. (.*)$/m.exec(body)?.[1];
  assert.ok(step, `${IMPLEMENT}'s "## Each Issue" has no step 6`);
  assert.match(step, /`## Trackbacks`/);
  for (const kind of [
    /manual workaround/,
    /wrong first attempt/,
    /blocking review finding/,
    /halt/,
  ]) {
    assert.match(step, kind);
  }
  assert.match(step, /without weighing/);
  assert.match(step, /`\/seed remember` on the spot/);
});

test('a halt records itself and the 🛑 report lists Trackbacks without verdicts', () => {
  const body = requireSection(IMPLEMENT, '## Stop conditions');
  assert.match(body, /halted Issue's `## Trackbacks`/);
  assert.match(body, /Trackbacks so far.*without verdicts/);
});

test('the end report carries a Lessons section with one verdict per Trackback', () => {
  const body = requireSection(IMPLEMENT, '## The end report');
  assert.match(body, /`Lessons`/);
  assert.match(body, /recorded as <route>/);
  assert.match(body, /not recorded because <reason>/);
  assert.match(body, /no Trackbacks/);
});

test('/seed fix from a Batch review writes a Trackbacks: line, and a standalone run keeps its nudge', () => {
  const body = requireSection(FIX, '## 6 — Verify and commit');
  assert.match(body, /Batch review, weigh nothing/);
  assert.match(body, /`Trackbacks:` line in the commit body/);
  assert.match(
    body,
    /weigh it against the \[capture-worthiness test\]\(remember\.md#1--apply-the-capture-worthiness-test\) before committing, and `\/seed remember` it/,
  );
});

test('a halt in the Batch review is named in the 🛑 report by the agent', () => {
  const body = requireSection(IMPLEMENT, '## Stop conditions');
  assert.match(body, /Batch review, with every Issue closed, list it in the `🛑` report only/);
});

test('a halted Batch reports Trackbacks so far in place of Lessons verdicts', () => {
  const body = requireSection(IMPLEMENT, '## The end report');
  assert.match(body, /On a halt, `Trackbacks so far` replaces `Lessons`/);
});

test('a /seed fix guardrail stop in a Batch review weighs nothing', () => {
  const body = requireSection(FIX, '## Guardrails — stop instead of grinding');
  assert.match(body, /Called from a Batch review, weigh nothing/);
});

test('step 5 asks for an applied line when a lesson changed the work', () => {
  const body = requireSection(IMPLEMENT, '## Each Issue');
  const step = /^5\. (.*)$/m.exec(body)?.[1];
  assert.ok(step, `${IMPLEMENT}'s "## Each Issue" has no step 5`);
  assert.match(step, /`Lesson <id8> applied: <the evidence its Check names>`/);
  assert.match(step, /When a lesson changed what you did/);
  assert.match(step, /`Lesson <id8> wrong: <why>`/);
  assert.match(step, /A Shown lesson that did not fit the work needs no line/);
});

test('the Built format names the wrong line, and close lists lessons without a verdict', () => {
  const body = requireSection(TRACKER, '## The Built section');
  assert.match(body, /`Lesson <id8> wrong: <why>` for each Shown lesson whose content was false/);
  assert.match(body, /A Shown lesson that did not fit the work needs no line/);
  assert.match(body, /`seed\.mjs close` lists the lessons shown for the ticket/);
});

test('/seed fix from a Batch review writes the wrong line for a Shown lesson whose content was false', () => {
  const body = requireSection(FIX, '## 6 — Verify and commit');
  assert.match(
    body,
    /`Lesson <id8> wrong: <why>` line for each Shown lesson whose content was false for it, no line for one that did not fit it/,
  );
});

test('a Batch on a Host without hooks runs seed.mjs lesson for the catalog', () => {
  const body = requireSection(IMPLEMENT, '## Read once');
  assert.match(body, /When it did not arrive — a Host without hooks — run `seed\.mjs lesson`/);
});

test('/seed fix from a Batch review writes the applied line beside its Trackbacks: line', () => {
  const body = requireSection(FIX, '## 6 — Verify and commit');
  assert.match(body, /`Trackbacks:` line.*`Lesson <id8> applied: <the evidence its Check names>`/s);
});

test('the Lesson sweep matches each Trackback against the lessons in scope before judging', () => {
  const body = requireSection(IMPLEMENT, '## The Lesson sweep');
  const match = body.indexOf('**Match.**');
  assert.ok(match !== -1 && match < body.indexOf('**Judge.**'), 'Match must come before Judge');
  assert.match(body, /run `seed\.mjs lessons`: it lists every live lesson/);
  assert.match(body, /whatever feature recorded it/);
  assert.match(body, /is a \*\*missed lesson\*\*/);
  assert.match(body, /never "not recorded because it duplicates a lesson"/);
  assert.match(body, /rewrite the When .* or the Do and Check/);
  assert.match(body, /Judge\.\*\* Hold each unmatched Trackback/);
});

test('the Lesson sweep treats a wrong verdict as a missed lesson and a misfire as a paths fix', () => {
  const body = requireSection(IMPLEMENT, '## The Lesson sweep');
  assert.match(body, /gather every `Lesson <id8> wrong:` line/);
  assert.match(body, /`Lessons-shown:` trailers since the merge-base name that no `applied` line/);
  assert.match(body, /A `Lesson <id8> wrong:` line is a missed lesson too/);
  assert.match(body, /A lesson shown and not applied is a misfire, not a missed lesson/);
  assert.match(body, /narrow its `paths` when it reached a file it does not apply to/);
  assert.match(body, /its supersede adds them/);
});

test('the end report names a missed lesson and what was sharpened', () => {
  const body = requireSection(IMPLEMENT, '## The end report');
  assert.match(body, /`→ missed lesson <id8>: sharpened its <When \| Do and Check>`/);
});

test('/seed fix takes only a behaviour-changing finding from a Batch review, and a bulk commit is no Trackback source', () => {
  assert.match(
    read(FIX),
    /A Batch review sends `\/seed fix` only a finding whose fix changes behaviour/,
  );
  assert.match(
    read('.claude/skills/seed/docs/memory.md'),
    /never a Batch review's bulk commit, which writes none/,
  );
});

test('the end report names the lessons applied in the Batch', () => {
  const body = requireSection(IMPLEMENT, '## The end report');
  assert.match(body, /one line naming the lessons applied in the Batch/);
});
