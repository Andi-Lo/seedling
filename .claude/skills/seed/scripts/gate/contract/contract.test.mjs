/* eslint-disable */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { checkBundle } from './contract.mjs';

const ROUTER = `---
name: seed
description: The workflow; use the remember command to record a lesson.
---

# /seed

## Commands

| Command | Reference | Does |
| --- | --- | --- |
| \`grill\` | [grill.md](reference/grill.md) | Interviews. |
| \`fix\` | [fix.md](reference/fix.md) | Fixes. |

## Methods

| Method | Reference |
| --- | --- |
| \`testing\` | [testing.md](reference/testing.md) |
`;

function makeBundle({ router = ROUTER, references = {} } = {}) {
  const dir = mkdtempSync(path.join(tmpdir(), 'seed-bundle-'));
  mkdirSync(path.join(dir, 'reference'));
  writeFileSync(path.join(dir, 'SKILL.md'), router);
  const files = {
    'grill.md':
      '# Grill\n\nThen run `/seed fix`, holding tests to [testing](testing.md#good-tests).\n',
    'fix.md': '# Fix\n\nSee [the reproducer](#the-reproducer).\n\n## The reproducer\n\nx\n',
    'testing.md': '# Testing\n\n## Good tests\n\n```md\n[not a link](nowhere.md)\n```\n',
    ...references,
  };
  for (const [name, content] of Object.entries(files)) {
    if (content !== null) writeFileSync(path.join(dir, 'reference', name), content);
  }
  return dir;
}

function problemsOf(options) {
  const dir = makeBundle(options);
  try {
    return checkBundle(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test('a bundle whose router, references, and links agree passes', () => {
  assert.deepEqual(problemsOf(), []);
});

test('a command without its reference file fails', () => {
  assert.match(
    problemsOf({ references: { 'fix.md': null } }).join('\n'),
    /"fix" has no reference file/,
  );
});

test('a reference file the router does not list fails', () => {
  assert.match(
    problemsOf({ references: { 'stray.md': '# Stray\n' } }).join('\n'),
    /reference\/stray\.md: not listed/,
  );
});

test('a branch file a listed reference links to passes', () => {
  const references = {
    'fix.md': '# Fix\n\nA rare case reads [the branch](fix-rare.md).\n',
    'fix-rare.md': '# Rare case\n',
  };
  assert.deepEqual(problemsOf({ references }), []);
});

test('a branch file linked with a ./ prefix passes', () => {
  const references = {
    'fix.md': '# Fix\n\nA rare case reads [the branch](./fix-rare.md).\n',
    'fix-rare.md': '# Rare case\n',
  };
  assert.deepEqual(problemsOf({ references }), []);
});

test('a linked branch file not named after its parent fails', () => {
  const references = {
    'fix.md': '# Fix\n\nA rare case reads [the branch](rare.md).\n',
    'rare.md': '# Rare case\n',
  };
  assert.match(
    problemsOf({ references }).join('\n'),
    /reference\/rare\.md: a branch file is named <parent>-<branch>\.md after a listed file that links to it/,
  );
});

test('a file only an unlisted file links to fails', () => {
  const references = {
    'stray.md': '# Stray\n\n[orphan](orphan.md)\n',
    'orphan.md': '# Orphan\n',
  };
  assert.match(problemsOf({ references }).join('\n'), /reference\/orphan\.md: not listed/);
});

test('a dead internal link fails, by file and by heading', () => {
  const byFile = problemsOf({ references: { 'grill.md': '# Grill\n\n[gone](gone.md)\n' } });
  assert.match(byFile.join('\n'), /grill\.md: link to gone\.md does not resolve/);
  const byHeading = problemsOf({ references: { 'grill.md': '# Grill\n\n[x](testing.md#nope)\n' } });
  assert.match(byHeading.join('\n'), /testing\.md#nope names no heading/);
});

test('a /seed mention of a command the router does not list fails', () => {
  const problems = problemsOf({ references: { 'grill.md': '# Grill\n\nRun `/seed shipit`.\n' } });
  assert.match(problems.join('\n'), /\/seed shipit is not a command/);
});

test("a description that does not name the remember command's job fails", () => {
  const router = ROUTER.replace('use the remember command to record a lesson', 'a workflow');
  assert.match(problemsOf({ router }).join('\n'), /does not name the remember/);
});

test('a router row pointing at the wrong file fails', () => {
  const router = ROUTER.replace('[fix.md](reference/fix.md)', '[fix.md](reference/grill.md)');
  assert.match(problemsOf({ router }).join('\n'), /"fix" must point at reference\/fix\.md/);
});
