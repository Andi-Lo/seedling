// What this guards: the manifest assigns every `copy`-tier path an ownership class, but a
// consumer never opens the manifest -- the header at the top of the file is the only place the
// decision reaches them (see CONTEXT.md's Ownership header entry). A file whose header is
// missing, or whose header names a different class than the manifest does, ships a lie: apply
// will treat it by the manifest's class regardless of what the comment says.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { MANIFEST, OWNERSHIP_HEADERS } from './dist-manifest.mjs';
import { ownershipClass } from './dist-build.mjs';

const repoRoot = path.resolve(import.meta.dirname, '..', '..');

// The known "project changes go to" seams a `harness` header's clause may name, beyond an
// arbitrary Project doc under docs/agents/ -- see .seed/issues/consumer-ownership/spec.md's
// "Ownership headers are fixed strings per class". Derived from the manifest's own `config`
// class rather than hand-listed a second time, so a new seam registered there is recognized
// here for free; filtered to `.mjs`/`.js` since a seam is a file a harness header points a
// clause at, not a JSON/markdown config file.
function knownSeams() {
  return MANIFEST.classes.config.filter((filePath) => /\.(mjs|js)$/.test(filePath));
}

function firstCommentLine(source) {
  const lines = source.split('\n');
  const line = lines[0].startsWith('#!') ? lines[1] : lines[0];
  return line ?? '';
}

function copyTierCodeFiles() {
  return MANIFEST.copy.filter((filePath) => /\.(mjs|js)$/.test(filePath));
}

test("every copy-tier .mjs/.js file opens with its class's ownership header", () => {
  const problems = [];

  for (const filePath of copyTierCodeFiles()) {
    const cls = ownershipClass(MANIFEST, filePath);
    const source = readFileSync(path.join(repoRoot, filePath), 'utf8');
    const line = firstCommentLine(source);

    if (cls === 'config' || cls === 'merge') {
      if (line !== OWNERSHIP_HEADERS[cls]) {
        problems.push(
          `${filePath}: expected the '${cls}' header (${JSON.stringify(OWNERSHIP_HEADERS[cls])}), ` +
            `first line is ${JSON.stringify(line)}`,
        );
      }
      continue;
    }

    if (cls === 'harness') {
      if (!line.startsWith(OWNERSHIP_HEADERS.harness)) {
        problems.push(
          `${filePath}: expected the 'harness' header to start with ` +
            `${JSON.stringify(OWNERSHIP_HEADERS.harness)}, first line is ${JSON.stringify(line)}`,
        );
        continue;
      }
      const rest = line.slice(OWNERSHIP_HEADERS.harness.length);
      const clause = rest.endsWith('.') ? rest.slice(0, -1) : rest;
      if (!clause) {
        problems.push(`${filePath}: 'harness' header names no "project changes go to" clause`);
        continue;
      }
      const seams = knownSeams();
      const isKnownSeam = seams.includes(clause);
      const isRealPath = existsSync(path.join(repoRoot, clause));
      if (!isKnownSeam && !isRealPath) {
        problems.push(
          `${filePath}: 'harness' header's clause '${clause}' names neither a known seam ` +
            `(${seams.join(', ')}) nor a path that exists in this repo`,
        );
      }
      continue;
    }

    problems.push(`${filePath}: manifest resolves this path to an unexpected class '${cls}'`);
  }

  assert.deepEqual(problems, []);
});
