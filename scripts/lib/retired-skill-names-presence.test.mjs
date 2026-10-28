// Maintainer-side guard: the Seed bundle's router and references name every command as
// `/seed <command>` and call the tracker through `seed.mjs`, never by a Skill name or tracker path
// that no longer exists.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

const bundle = path.resolve(import.meta.dirname, '..', '..', '.claude', 'skills', 'seed');
const documents = [
  path.join(bundle, 'SKILL.md'),
  ...readdirSync(path.join(bundle, 'docs')).map((name) => path.join(bundle, 'docs', name)),
  ...readdirSync(path.join(bundle, 'reference')).map((name) =>
    path.join(bundle, 'reference', name),
  ),
];

const RETIRED_SKILLS = [
  'ask-matt',
  'grill-with-docs',
  'explore-spec',
  'to-spec',
  'to-tickets',
  'code-review',
  'improve-codebase-architecture',
  'tdd',
  'orchestrate',
  'wayfinder',
  'grill-me',
  'teach',
  'to-questionnaire',
  'wizard',
  'pr-summary',
  'resolving-merge-conflicts',
  'mcp-builder',
  'create-readme',
  'security-audit',
  'skill-reviewer-and-enhancer',
  'write-a-skill',
  'writing-for-agents',
  'clean-code',
  'grilling',
  'domain-modeling',
  'codebase-design',
  'diagnosing-bugs',
  'code-comments',
  'clean-english',
  'document-architecture',
  'implement',
  'fix',
  'remember',
  'spike',
  'triage',
  'handoff',
  'prototype',
  'research',
  'explain',
];
const SLASH_INVOCATION = new RegExp(`(^|[\\s(\`*])/(${RETIRED_SKILLS.join('|')})(?![\\w-])`, 'm');
const V4_TRACKER =
  /npm run seed:|\.seed\/scripts\/|\.seed\/ui\/|skills\/(?!seed\/)[a-z-]+\/SKILL\.md/;

test('no bundle document invokes a Skill by its old /<skill> name', () => {
  const offenders = documents.filter((file) => SLASH_INVOCATION.test(readFileSync(file, 'utf8')));
  assert.deepEqual(
    offenders.map((file) => path.relative(bundle, file)),
    [],
  );
});

test('no bundle document calls the tracker or a Skill by its v4 path', () => {
  const offenders = documents.filter((file) => V4_TRACKER.test(readFileSync(file, 'utf8')));
  assert.deepEqual(
    offenders.map((file) => path.relative(bundle, file)),
    [],
  );
});

test('/seed help links the README at the tag in the bundle VERSION file', () => {
  const help = readFileSync(path.join(bundle, 'reference', 'help.md'), 'utf8');
  assert.match(help, /\.claude\/skills\/seed\/VERSION/);
  assert.match(help, /github\.com\/Andi-Lo\/seedling\/blob\/<tag>\/README\.md/);
  assert.match(readFileSync(path.join(bundle, 'VERSION'), 'utf8'), /^v\d+\.\d+\.\d+\n$/);
});
