import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// The Spike's rules (batch-workflow spec, seam 3), each anchored to the section an agent reads it in.
const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const SPIKE = '.claude/skills/seed/reference/spike.md';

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

test('/seed spike is a router command with its reference', () => {
  assert.ok(existsSync(path.join(repoRoot, SPIKE)));
  assert.match(
    read('.claude/skills/seed/SKILL.md'),
    /\| `spike` +\| \[spike\.md\]\(reference\/spike\.md\)/,
  );
});

test('a Spike creates a worktree, explores, specs with "Decided without you", cuts Issues, runs a Batch', () => {
  const body = requireSection(SPIKE, '## Run');
  for (const step of [
    /worktree and branch/,
    /explore/i,
    /## Decided without you/,
    /Issues/,
    /Batch/,
  ]) {
    assert.match(body, step);
  }
});

test("a Spike's spec and Issues stay on its branch", () => {
  assert.match(requireSection(SPIKE, '## Run'), /stay on the Spike's branch/);
});

test('a Spike stops only for irreversible actions and never pushes on its own', () => {
  const body = requireSection(SPIKE, '## Stops');
  assert.match(body, /only for irreversible actions/);
  assert.match(body, /never pushes on its own/);
});

test('a Spike ends with a report, then asks keep or discard', () => {
  const body = requireSection(SPIKE, '## Report, then keep or discard');
  for (const part of [/what it built/, /decisions/, /how to try it/, /keep or discard/]) {
    assert.match(body, part);
  }
  assert.match(body, /\*\*Keep\*\*.*PR.*after the user confirms/);
  assert.match(body, /\*\*Discard\*\*.*worktree and the branch.*after the user confirms/);
});

test('a Spike applies the review fixes, answers its asks itself, and reports the leaves', () => {
  const run = requireSection(SPIKE, '## Run');
  assert.match(run, /the Batch applies its fix verdicts/);
  assert.match(
    run,
    /the Spike decides each ask, adds it to `## Decided without you`, and applies the decision/,
  );
  const report = requireSection(SPIKE, '## Report, then keep or discard');
  assert.match(report, /leave and issue verdicts/);
  assert.doesNotMatch(report, /advisory findings/);
});

test('the router lists /spike beside /explore-spec and says when to reach for each', () => {
  const markdown = read('.claude/skills/seed/reference/help.md');
  const paragraph = markdown.split('\n\n').find((block) => block.includes('`/seed spike`'));
  assert.ok(paragraph, '.claude/skills/seed/reference/help.md never names /spike');
  assert.match(paragraph, /\/seed explore/);
  assert.match(paragraph, /judge/);
});
