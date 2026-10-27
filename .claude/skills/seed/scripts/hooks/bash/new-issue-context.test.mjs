/* eslint-disable */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { planSeedNewIssueContext } from './new-issue-context.mjs';

const DOC_TEXT = [
  'intro line',
  '- `npm run seed:new-issue -- <feature-slug> <title>` scaffolds a new issue. Omitting `--type` scaffolds one shape; passing it scaffolds another.',
  'trailing line',
].join('\n');

test('injects the doc bullet for a direct script invocation', () => {
  const plan = planSeedNewIssueContext(
    'node .claude/skills/seed/scripts/seed.mjs new-issue harness-hardening "some title" --type task',
    DOC_TEXT,
  );
  assert.equal(plan.inject, true);
  assert.match(plan.context, /npm run seed:new-issue/);
});

test('injects the doc bullet for the npm script form', () => {
  const plan = planSeedNewIssueContext(
    'npm run seed:new-issue -- harness-hardening "some title"',
    DOC_TEXT,
  );
  assert.equal(plan.inject, true);
});

test('does not inject for an unrelated command', () => {
  assert.equal(planSeedNewIssueContext('npm run lint', DOC_TEXT).inject, false);
});

test('does not inject for a command that only mentions the name, e.g. a commit message', () => {
  const plan = planSeedNewIssueContext(
    'git commit -m "docs: explain seed-new-issue.mjs and seed:new-issue"',
    DOC_TEXT,
  );
  assert.equal(plan.inject, false);
});

test('does not inject for a grep that merely searches for the name', () => {
  const plan = planSeedNewIssueContext('grep -n "seed:new-issue" package.json', DOC_TEXT);
  assert.equal(plan.inject, false);
});

test('does not inject when no command given', () => {
  assert.equal(planSeedNewIssueContext(undefined, DOC_TEXT).inject, false);
});

test('does not inject when the doc has no matching bullet', () => {
  const plan = planSeedNewIssueContext(
    'node .claude/skills/seed/scripts/seed.mjs new-issue foo bar',
    'no bullet here',
  );
  assert.equal(plan.inject, false);
});

test('does not inject when the doc text is missing entirely', () => {
  const plan = planSeedNewIssueContext(
    'node .claude/skills/seed/scripts/seed.mjs new-issue foo bar',
    undefined,
  );
  assert.equal(plan.inject, false);
});
