// What this guards: .seed/agents/docs/ moved (ADR 0009) but its own internal relative links kept
// pointing at their pre-move targets -- e.g. WORKFLOW.md still linked `agents/memory.md` after
// memory.md became its sibling. The Skills contract check (scripts/check-skills-contract.mjs)
// only walks skills/, so nothing else catches a relative link under this directory going stale.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import path from 'node:path';

const repoRoot = path.resolve(import.meta.dirname, '..', '..');
const docsDir = path.join(repoRoot, '.seed', 'agents', 'docs');

function markdownFiles(dir) {
  const files = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) files.push(...markdownFiles(full));
    else if (entry.name.endsWith('.md')) files.push(full);
  }
  return files;
}

function relativeLinkTargets(source) {
  const targets = [];
  for (const match of source.matchAll(/\]\(([^)]+)\)/g)) {
    const target = match[1];
    if (/^(https?:|mailto:)/.test(target)) continue;
    if (target.startsWith('#')) continue;
    targets.push(target.split('#')[0]);
  }
  return targets;
}

test('every relative link under .seed/agents/docs/ resolves from its own file', () => {
  const problems = [];

  for (const file of markdownFiles(docsDir)) {
    const source = readFileSync(file, 'utf8');
    for (const target of relativeLinkTargets(source)) {
      if (!target) continue;
      const resolved = path.resolve(path.dirname(file), target);
      if (!existsSync(resolved)) {
        problems.push(
          `${path.relative(repoRoot, file)} links "${target}" -> missing ${path.relative(repoRoot, resolved)}`,
        );
      }
    }
  }

  assert.deepEqual(problems, []);
});
