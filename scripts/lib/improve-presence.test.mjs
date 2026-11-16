import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// The improvement cycle's rules (improvement-cycle spec, seam 5), each anchored to the section an
// agent reads it in.
const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const IMPROVE = '.claude/skills/seed/reference/improve.md';
const CYCLE_DOC = '.claude/skills/seed/docs/improvement-cycle.md';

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

test('/seed improve is a router command, listed in help and the README', () => {
  assert.match(
    read('.claude/skills/seed/SKILL.md'),
    /\| `improve` +\| \[improve\.md\]\(reference\/improve\.md\)/,
  );
  assert.match(
    requireSection('.claude/skills/seed/reference/help.md', '## Codebase health'),
    /`\/seed improve`/,
  );
  assert.match(read('README.md'), /^\| .* \| `\/seed improve/m);
});

test('a run takes an exclusive lock in the main checkout, replaced after a day', () => {
  const body = requireSection(IMPROVE, '### The lock');
  assert.match(body, /`\.seed\/\.local\/improve\.lock` in the main checkout/);
  assert.match(body, /set -C/);
  assert.match(body, /older than a day belongs to a run that died/);
  assert.match(body, /report the lock and stop/);
  assert.match(body, /Remove the lock when the run ends/);
});

test('a run does nothing while a branch with the prefix waits; ancestry does not decide', () => {
  const body = requireSection(IMPROVE, '### The waiting branch');
  assert.match(
    body,
    /does nothing while a branch with the cycle's prefix waits, locally or on `origin`/,
  );
  assert.match(body, /merged or closed, read through `gh`/);
  assert.match(body, /until the maintainer keeps or discards it/);
  assert.match(body, /Ancestry does not decide/);
});

test('a named Issue builds as one Batch, with no ranking, from land on the default branch', () => {
  const body = requireSection(IMPROVE, '## Building a named Issue');
  assert.match(body, /one or more Issue paths of one Feature, each `ready-for-agent`/);
  assert.match(body, /no ranking, no proposal, and no skeptic/);
  assert.match(body, /memory `inactive` too/);
  assert.match(body, /named for the Feature and the first Issue's number/);
  assert.match(body, /start gate posted as a record and landing read from `improve\.land`/);
  assert.match(
    body,
    /would stop for is made, recorded in that Issue's Built section, and listed as an ask/,
  );
  assert.match(
    body,
    /default branch's committed Consumer config .*never from the run's own worktree/,
  );
  assert.match(body, /discard writes no declined record/);
});

test('land on pushes after re-checking origin and opens a draft over an ask; land off keeps it local', () => {
  const body = requireSection(IMPROVE, '## Hand-over');
  assert.match(body, /checks `origin` again before it pushes/);
  assert.match(body, /`gh pr create`/);
  assert.match(body, /`--draft`, each listed at the top of the description/);
  assert.match(body, /branch local and the description drafted/);
  assert.match(
    body,
    /\*\*`\/seed improve keep`\*\* pushes the waiting branch.*after the maintainer confirms/,
  );
  assert.match(
    body,
    /\*\*`\/seed improve discard`\*\* removes its worktree and branch.*after the maintainer confirms/,
  );
  assert.match(body, /Neither takes an argument/);
});

test("the stops: a Spike's, the remote lifted only with land, and no write outside the cycle's own", () => {
  const body = requireSection(IMPROVE, '## Stops');
  assert.match(body, /A Spike's stops hold/);
  assert.match(
    body,
    /Reaching the remote is the one Spike stop the cycle lifts, and only with `land` on/,
  );
  assert.match(
    body,
    /never merges, never enables auto-merge, and never writes to the default branch/,
  );
  assert.match(
    body,
    /never writes a seedling-owned path in a consumer, and never writes in another repository's checkout/,
  );
  assert.match(body, /`improve\.bundleSource`/);
  assert.match(
    body,
    /A change to the cycle itself is an ask.*the `improve` section of Consumer config, this reference, its presence test.*a gate step removed or loosened/,
  );
});

test('the report is the last message, and a run with nothing to do says why in one line', () => {
  const body = requireSection(IMPROVE, '## The report');
  assert.match(body, /last message is its report/);
  assert.match(body, /nothing to do says so in one line with the reason/);
  assert.match(body, /No report file is written/);
});

test('the trigger contract names the session, its permissions, and no scheduler', () => {
  const body = requireSection(CYCLE_DOC, '## The trigger');
  assert.match(body, /Host session opened in the repository/);
  assert.match(body, /git and node.*`gh` when `land` is on/);
  assert.match(body, /last message is the run's report/);
  assert.match(body, /On a Host without subagents every stage runs inline, in sequence/);
  assert.doesNotMatch(body, /Task Scheduler|cron|launchd/i);
});

test("seedling's own Consumer config marks it as the bundle's source", () => {
  assert.equal(JSON.parse(read('.seed/config.json')).improve.bundleSource, true);
});
