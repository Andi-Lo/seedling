// Maintainer-side guard, not part of the shipped bundle: the lesson shape is enforced by
// `seed.mjs remember`, but the writing rules that make a shaped lesson worth following exist only
// as `/seed remember` step 3's text. Each rule is anchored to that section, where the agent
// writing an entry reads it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { LESSON_LABELS } from '../../.claude/skills/seed/scripts/memory/log/log-validation.mjs';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const REMEMBER = '.claude/skills/seed/reference/remember.md';

function section(heading) {
  const markdown = readFileSync(path.join(repoRoot, REMEMBER), 'utf8');
  const start = markdown.indexOf(`\n${heading}\n`);
  assert.notEqual(
    start,
    -1,
    `${REMEMBER} has no "${heading}" section — if it was rewritten, re-place the rules rather ` +
      'than deleting this test',
  );
  const level = heading.match(/^#+/)[0].length;
  const rest = markdown.slice(start + heading.length + 2);
  const next = rest.search(new RegExp(`\\n#{1,${level}} `));
  return next === -1 ? rest : rest.slice(0, next);
}

test('step 3 names every label the shape check enforces, in order', () => {
  const body = section('## 3 — Phrase and assemble the entry');
  const positions = LESSON_LABELS.map((label) => body.indexOf(`**${label}:**`));
  assert.ok(
    positions.every((at) => at !== -1),
    `step 3 must name each of ${LESSON_LABELS.join(', ')} as a bold label`,
  );
  assert.deepEqual(
    [...positions].sort((a, b) => a - b),
    positions,
  );
});

test('every writing rule carries a failing and a passing example', () => {
  const rules = section('### Writing rules')
    .split('\n')
    .filter((line) => line.startsWith('- **'));
  assert.ok(rules.length >= 8, `expected the eight writing rules, found ${rules.length}`);
  for (const rule of rules) {
    assert.match(rule, /Fails: /, `no failing example: ${rule.slice(0, 60)}`);
    assert.match(rule, /Passes: /, `no passing example: ${rule.slice(0, 60)}`);
  }
});

test('the writing rules name the moment, the step, the evidence, and the cost', () => {
  const body = section('### Writing rules');
  assert.match(body, /\*\*When names a moment, not a topic:\*\*/);
  assert.match(body, /\*\*Do is one step, verb first, that leaves something behind\.\*\*/);
  assert.match(body, /\*\*Check names evidence another reader can see:\*\*/);
  assert.match(body, /Without a Check, the Do is a goal/);
  assert.match(body, /\*\*Because is one clause:\*\*/);
});

test('the writing rules list the missing-step words, the path rule, the self-test, and the essay route', () => {
  const body = section('### Writing rules');
  assert.match(body, /ensure, make sure, be careful, remember to, consider, properly/);
  assert.match(body, /"always" or "never" with no step after it/);
  assert.match(body, /repository-relative path, in backticks/);
  assert.match(
    body,
    /would an agent reading only this entry, at the When moment, do something different within the next minute\?/,
  );
  assert.match(body, /\*\*Essays are docs\.\*\*/);
  assert.match(body, /one-line lesson that points at it/);
});

test('a When that names a file sets paths, and the fields table lists paths', () => {
  assert.match(section('### Writing rules'), /\*\*A When that names a file sets `paths`\*\*/);
  assert.match(section('### Fields'), /^\| `paths` +\| lesson or `supersede`, optional/m);
});

test('step 3 works the spec-section lesson from before to after', () => {
  const body = section('### Worked example');
  assert.match(body, /Build every rule in the spec section an Issue points at, or stop and ask\./);
  assert.match(
    body,
    /When: claiming an Issue that cites a spec section\. Do: add an acceptance criterion for each rule of the section no box covers\. Check: every rule sentence maps to a box\. Because: a rule with no box ships unbuilt and only the review catches it\./,
  );
});

test('step 1 reads "Actionable" as a Do and a Check', () => {
  const body = section('## 1 — Apply the capture-worthiness test');
  assert.match(body, /\*\*Actionable\*\* — you can write a Do and a Check/);
});
