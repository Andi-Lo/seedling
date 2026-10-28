import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// A stop-point nudge is one sentence inside a Skill's own stop list, which is what makes it
// cheap -- and also what makes it easy to lose: a future edit that rewrites the stop list takes
// the nudge with it, silently, and the memory loop goes back to writing only at close-out. Skill
// text has no other rail in this repo, so this asserts the sentence is still there.
//
// Anchored to the section, never to the whole file. `/fix` names `/remember` a second time in its
// step 6 close-out nudge, so a file-wide search would keep passing after the guardrail nudge was
// deleted -- it would assert nothing about the case it exists for.
const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

const NUDGE_SITES = [
  {
    skill: '.claude/skills/seed/reference/fix.md',
    heading: '## Guardrails — stop instead of grinding',
  },
];

function sectionBody(markdown, heading) {
  const start = markdown.indexOf(heading);
  if (start === -1) return null;
  const rest = markdown.slice(start + heading.length);
  const nextHeading = rest.search(/\n## /);
  return nextHeading === -1 ? rest : rest.slice(0, nextHeading);
}

for (const { skill, heading } of NUDGE_SITES) {
  test(`${skill} still carries a /remember nudge inside "${heading}"`, () => {
    const markdown = readFileSync(path.join(repoRoot, skill), 'utf8');
    const body = sectionBody(markdown, heading);

    assert.notEqual(body, null, `${skill} no longer has a section titled "${heading}"`);
    assert.ok(
      body.includes('/seed remember'),
      `${skill}'s "${heading}" section no longer nudges toward /remember — if the section was ` +
        'rewritten, re-place the nudge rather than deleting this test',
    );
  });
}
