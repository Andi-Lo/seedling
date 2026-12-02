import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// The Batch rules /implement carries and the retirement of /orchestrate (batch-workflow spec,
// seam 3), each anchored to the section an agent reads it in.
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

function markdownFilesUnder(relativeDir) {
  return readdirSync(path.join(repoRoot, relativeDir), { recursive: true })
    .filter((entry) => entry.endsWith('.md'))
    .map((entry) => path.join(relativeDir, entry));
}

const IMPLEMENT = '.claude/skills/seed/reference/implement.md';

test('architecture guidance resolves a configured path and distinguishes missing defaults from errors', () => {
  const body = read('.claude/skills/seed/docs/architecture-document.md');
  assert.match(body, /`docs\.architecture`.*`\.seed\/config\.json`/);
  assert.match(body, /relative to the repository root/);
  assert.match(body, /non-empty.*file path/);
  assert.match(body, /configured file is missing.*configuration error/);
  assert.match(body, /Without an override.*`ARCHITECTURE\.md`.*if it exists/);
  assert.match(body, /otherwise continue without architecture guidance/);
  assert.match(body, /creating.*configured destination.*`ARCHITECTURE\.md`/);
  assert.match(body, /resolved path or explicit absence.*delegated agents/);
});

test('architecture sources resolve the ADR directory, nested instruction files, and CONTEXT.md', () => {
  const doc = '.claude/skills/seed/docs/architecture-document.md';
  const adr = requireSection(doc, '## The ADR directory');
  assert.match(adr, /`docs\.adr`.*`\.seed\/config\.json`/);
  assert.match(adr, /directory path relative to the repository root/);
  assert.match(adr, /configured directory is missing.*configuration error/);
  assert.match(adr, /Without an override.*`docs\/adr\/`.*only if it exists/);
  const nested = requireSection(doc, '## Nested instruction files');
  assert.match(nested, /`AGENTS\.md` or `CLAUDE\.md`/);
  assert.match(nested, /ancestors up to the repository root/);
  assert.match(requireSection(doc, '## CONTEXT\\.md'), /domain terms/);
});

test('no reference or harness doc names docs/adr/ as a fixed path', () => {
  const docs = [
    ...markdownFilesUnder('.claude/skills/seed/reference'),
    ...markdownFilesUnder('.claude/skills/seed/docs'),
  ].filter((file) => !file.endsWith('architecture-document.md'));
  const fixed = docs.filter((file) =>
    /`docs\/adr\/\*?`/.test(read(file).replace(/default,? `docs\/adr\/`/g, '')),
  );
  assert.deepEqual(fixed, []);
  assert.deepEqual(
    docs.filter((file) => /`docs\/adr\/[^`*]+`/.test(read(file))),
    ['.claude/skills/seed/docs/memory.md', '.claude/skills/seed/docs/quality-gate-hooks.md'].map(
      (file) => path.join(file),
    ),
    'only the two links to one seedling ADR record each name a file under docs/adr/',
  );
});

for (const command of [
  'implement',
  'review',
  'spec',
  'explore',
  'architecture',
  'document-architecture',
]) {
  test(`${command} uses the shared architecture-document rule instead of a fixed filename`, () => {
    const markdown = read(`.claude/skills/seed/reference/${command}.md`);
    assert.match(markdown, /\.\.\/docs\/architecture-document\.md/);
    assert.doesNotMatch(markdown, /`(?:docs\/)?ARCHITECTURE\.md`/);
  });
}

test('optional project docs are checked before reading or searching', () => {
  const body = requireSection('.claude/skills/seed/docs/instructions.md', '## Docs');
  assert.match(body, /Check.*exist.*before reading or searching/);
});

test('/implement takes a spec, Issue paths, or numbers and works them in dependency order', () => {
  const body = requireSection(IMPLEMENT, '## Invocation');
  assert.match(body, /spec path/);
  assert.match(body, /Issue paths/);
  assert.match(body, /`#N`/);
  assert.match(body, /dependency order/);
  assert.match(body, /Batch of one/);
});

test('the start gate shows order, area and interface with conventions, stop conditions, and land', () => {
  const body = requireSection(IMPLEMENT, '## The start gate');
  for (const item of [
    /Issue order/,
    /area and interface/,
    /architecture document/i,
    /stop conditions/,
    /land.*default.*no/i,
  ]) {
    assert.match(body, item);
  }
});

test('/implement states one claim at a time and a Built section at every close', () => {
  const body = requireSection(IMPLEMENT, '## Each Issue');
  assert.match(body, /one claim at a time/i);
  assert.match(body, /## Built/);
  assert.match(body, /seed\.mjs close/);
});

test('/implement reads each closed Issue ledger entry, Built section plus later trailer commits', () => {
  const body = requireSection(IMPLEMENT, '## Each Issue');
  assert.match(body, /ledger entry/);
  assert.match(body, /later commits carrying its `Ticket:` trailer/);
});

test('the stop conditions name the area and the interface, and a new module inside is not a stop', () => {
  const body = requireSection(IMPLEMENT, '## Stop conditions');
  assert.match(body, /outside the spec's area/);
  assert.match(body, /interface or seams beyond the spec/);
  assert.match(body, /new module inside the area is not a stop/);
  assert.match(body, /design choice the spec and conventions leave open/);
  assert.doesNotMatch(body, /decides design choices/);
  assert.match(body, /irreversible/);
});

test('/implement runs the Batch review once, leaves the Architecture decision to it, and never asks to hand over', () => {
  const body = requireSection(IMPLEMENT, '## The Batch review');
  assert.match(body, /`\/seed review <merge-base>`/);
  assert.doesNotMatch(body, /two or more Issues|`architecture` argument/);
  assert.match(body, /reproducer passes is dropped as a false positive, never a halt/);
  assert.match(body, /once/);
  assert.match(body, /blocking/);
  assert.match(body, /`\/seed fix`/);
  assert.doesNotMatch(read(IMPLEMENT), /ask me if you should hand over/i);
});

test('/implement routes a fix by whether it changes behaviour, not by severity', () => {
  const body = requireSection(IMPLEMENT, '## The Batch review');
  assert.match(body, /The route follows the fix, never the severity/);
  assert.match(
    body,
    /Fix every finding whose fix changes behaviour, blocking or advisory, through `\/seed fix`/,
  );
  assert.match(body, /Every Correctness finding is one/);
  assert.match(body, /assertions unchanged/);
  assert.doesNotMatch(body, /Fix every \*\*blocking\*\* finding through/);
});

test('/implement applies every other fix in one plain commit per Issue, with no Trackbacks: line', () => {
  const body = requireSection(IMPLEMENT, '## The Batch review');
  assert.match(
    body,
    /every other \*\*fix\*\* verdict, blocking or advisory, in bulk: one plain commit per originating Issue/,
  );
  assert.match(body, /that Issue's `Ticket:` trailer and a body that lists every finding it fixes/);
  assert.match(body, /A bulk commit writes no `Trackbacks:` line/);
  assert.match(body, /the end report lists each finding with its verdict and commit/);
  assert.match(body, /A blocking finding still has to be fixed before the Batch lands/);
  assert.match(body, /A bulk commit that fails the gate is fixed in place/);
  assert.match(body, /a finding whose fix needs an assertion changed leaves the commit/);
  assert.match(
    body,
    /the rule applies to that finding's fix, never to the rest of its bulk commit/,
  );
});

test('/implement applies every fix verdict before the Lesson sweep', () => {
  const body = requireSection(IMPLEMENT, '## The Batch review');
  assert.match(body, /the review does not run again/);
  assert.match(body, /Turn a fix you cannot complete into an \*\*ask\*\*/);
  assert.match(body, /list its Trackback with the ask/);
  assert.match(body, /Discard a plain fix that fails the gate twice/);
  assert.doesNotMatch(body, /without acting on/);

  const sweep = requireSection(IMPLEMENT, '## The Lesson sweep');
  assert.match(sweep, /Once you have applied the review's fix verdicts/);
  assert.match(sweep, /the Trackbacks of the Batch review's asks/);
  assert.match(
    requireSection(IMPLEMENT, '## Stop conditions'),
    /a `\/seed fix` on a blocking finding hits one of its own guardrails/,
  );
});

test('open asks land as a draft PR and lead its description', () => {
  assert.match(requireSection(IMPLEMENT, '## Landing'), /ask open.*`gh pr create --draft`/);
  const report = requireSection(IMPLEMENT, '## The end report');
  assert.match(report, /→ <verdict>/);
  assert.match(report, /led by every open ask/);
});

test('the end report and the PR description carry the Axes line', () => {
  const report = requireSection(IMPLEMENT, '## The end report');
  assert.match(
    report,
    /an `Axes:` line naming every review axis that ran.*when Architecture was skipped/,
  );
  assert.match(report, /PR description.*carrying the `Axes:` line/);
  assert.match(report, /when it ran over an Effort's range, that Effort and its fixed point/);
});

test('/implement states the re-planning, delegation, and landing rules', () => {
  const replanning = requireSection(IMPLEMENT, '## Re-planning');
  assert.match(replanning, /next free number/);
  assert.match(replanning, /--blocks/);
  assert.match(replanning, /would not exist without the spec/);

  const delegation = requireSection(IMPLEMENT, '## Delegation');
  assert.match(delegation, /main session builds/);
  assert.match(delegation, /earlier ledger entries/);
  assert.match(delegation, /separate worktrees/);
  assert.match(delegation, /pin no model/i);

  const landing = requireSection(IMPLEMENT, '## Landing');
  assert.match(landing, /only when the start gate said land/);
  assert.match(landing, /halted Batch never pushes/i);
});

test('/orchestrate is deleted', () => {
  assert.equal(existsSync(path.join(repoRoot, 'skills/orchestrate')), false);
});

test('no live Skill or doc mentions /orchestrate', () => {
  const liveDocs = [
    ...markdownFilesUnder('.claude/skills/seed'),
    ...markdownFilesUnder('.claude/rules'),
    'README.md',
    'CONTEXT.md',
  ];
  const mentions = liveDocs.filter((file) => /\/orchestrate\b/.test(read(file)));
  assert.deepEqual(mentions, []);
});

test("spec.md's Placement asks only for area, interface, and conventions", () => {
  const body = requireSection('.claude/skills/seed/reference/spec.md', '## Placement');
  assert.match(body, /\*\*Area\.\*\*/);
  assert.match(body, /\*\*Interface\.\*\*/);
  assert.match(body, /\*\*Conventions it follows\.\*\*/);
  assert.doesNotMatch(body, /Home|module list/);
});

test("explore.md's spec draft defers to spec.md's template", () => {
  const body = requireSection('.claude/skills/seed/reference/explore.md', '## Spec draft template');
  assert.match(body, /\[spec\]\(spec\.md\)'s template, plus `## Approach` after Solution/);
  assert.doesNotMatch(body, /### Placement/);
});

test('/to-tickets writes Issues that name their slice and the spec sections they deliver', () => {
  const markdown = read('.claude/skills/seed/reference/tickets.md');
  assert.match(markdown, /ames the slice and the spec sections it delivers/);
  assert.match(markdown, /only what the spec does not say/);
  assert.match(markdown, /seed\.mjs new-issue/);
  assert.doesNotMatch(markdown, /local-ticket-template|issue-template/);
});

for (const file of ['.claude/skills/seed/reference/help.md', 'README.md']) {
  test(`${file} describes Batches and never says to /clear between Issues`, () => {
    const markdown = read(file);
    assert.match(markdown, /Batch/);
    assert.match(markdown, /start gate/);
    assert.match(markdown, /one review per Batch/i);
    assert.doesNotMatch(markdown, /\/clear`?(ing)?( context)? between/);
  });
}

test('WORKFLOW.md is gone and no live doc names it', () => {
  assert.equal(existsSync(path.join(repoRoot, '.seed', 'agents', 'docs', 'WORKFLOW.md')), false);
  const liveDocs = [
    ...markdownFilesUnder('.claude/skills/seed'),
    '.claude/rules/seedling.md',
    'README.md',
    'ARCHITECTURE.md',
  ];
  assert.deepEqual(
    liveDocs.filter((file) => /WORKFLOW\.md/.test(read(file))),
    [],
  );
});
