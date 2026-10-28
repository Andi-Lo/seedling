import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// The rules a Batch leans on in issue-tracker.md (batch-workflow spec, seam 3): the in-scope
// exception to creating tickets on the agent's own judgement, and the Built section's format.
// Each is anchored to its section, so moving a rule out of the section an agent reads fails here.
const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const ISSUE_TRACKER = '.claude/skills/seed/docs/issue-tracker.md';

function sectionBody(markdown, heading) {
  const match = new RegExp(`^${heading}$`, 'm').exec(markdown);
  if (!match) return null;
  const rest = markdown.slice(match.index + match[0].length);
  const restOutsideFences = rest.replace(/```[\s\S]*?```/g, (fence) => ' '.repeat(fence.length));
  const nextHeading = restOutsideFences.search(/\n## /);
  return nextHeading === -1 ? rest : rest.slice(0, nextHeading);
}

const markdown = readFileSync(path.join(repoRoot, ISSUE_TRACKER), 'utf8');

test('"Does this need a ticket?" carries the in-scope re-planning exception', () => {
  const body = sectionBody(markdown, '## Does this need a ticket\\?');
  assert.notEqual(body, null, `${ISSUE_TRACKER} has no "Does this need a ticket?" section`);
  assert.match(body, /In-scope re-planning during a Batch/);
  assert.match(body, /would not exist without the spec/);
  assert.match(body, /--blocks/);
  assert.match(body, /## Built/);
});

test('"The Built section" states what a Built section lists', () => {
  const body = sectionBody(markdown, '## The Built section');
  assert.notEqual(body, null, `${ISSUE_TRACKER} has no "The Built section" section`);
  for (const item of [
    /each file the ticket created, with the convention/,
    /entry points and seams/,
    /split off or added .*by number/,
    /placement decision, with its reason/,
  ]) {
    assert.match(body, item);
  }
});

test('the close ritual requires a Built section for done and exempts the other terminal statuses', () => {
  const body = sectionBody(markdown, '## The start/close ritual');
  assert.notEqual(body, null, `${ISSUE_TRACKER} has no "The start/close ritual" section`);
  assert.match(body, /`done` also requires a non-empty `## Built` section/);
  assert.match(body, /`resolved`, `wontfix`, and `superseded` close without one/);
  assert.match(body, /one claim at a time/);
});

test('"The Built section" defines a ledger entry and keeps the Built section unchanged after close', () => {
  const body = sectionBody(markdown, '## The Built section');
  assert.notEqual(body, null, `${ISSUE_TRACKER} has no "The Built section" section`);
  assert.match(
    body,
    /ledger entry is its Built section plus the later commits carrying its `Ticket:` trailer/,
  );
  assert.match(body, /stays as it was at close/);
});
