import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MANIFEST } from './dist-manifest.mjs';

// The Spike's rules (batch-workflow spec, seam 3), each anchored to the section an agent reads it in.
const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const SPIKE = 'skills/spike/SKILL.md';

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

test('/spike ships with the Skill tree', () => {
  assert.ok(existsSync(path.join(repoRoot, SPIKE)));
  assert.ok(existsSync(path.join(repoRoot, 'skills/spike/agents/openai.yaml')));
  assert.ok(MANIFEST.directories.some(({ from }) => from === 'skills'));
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

test('the router lists /spike beside /explore-spec and says when to reach for each', () => {
  const markdown = read('skills/ask-matt/SKILL.md');
  const paragraph = markdown.split('\n\n').find((block) => block.includes('`/spike`'));
  assert.ok(paragraph, 'skills/ask-matt/SKILL.md never names /spike');
  assert.match(paragraph, /\/explore-spec/);
  assert.match(paragraph, /judge/);
});
