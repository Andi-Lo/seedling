import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { listFilesRecursive } from './dist-build.mjs';
import { MANIFEST } from './dist-manifest.mjs';

// The directories where a hand-listed flat tier is the shipping mechanism -- as opposed to
// `skills/`, which ships wholesale through the `directories` tier and so has no omission
// footgun to close here.
const MONITORED_DIRECTORIES = [
  '.claude/hooks',
  'docs/agents',
  'scripts',
  '.seed/scripts',
  '.seed/ui',
];

function isMonitored(filePath) {
  return MONITORED_DIRECTORIES.some((dir) => filePath === dir || filePath.startsWith(`${dir}/`));
}

test('every file under the tool/script/doc directories is either shipped in the flat tier or explicitly excluded', () => {
  const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
  const shipped = new Set(MANIFEST.copy);
  const excluded = new Set(MANIFEST.exclude ?? []);

  const unaccounted = listFilesRecursive(repoRoot)
    .filter(isMonitored)
    .filter((filePath) => !shipped.has(filePath) && !excluded.has(filePath));

  assert.deepEqual(
    unaccounted,
    [],
    'add each of these to MANIFEST.copy (to ship it) or MANIFEST.exclude (to document why not) in scripts/lib/dist-manifest.mjs',
  );
});

test('MANIFEST.exclude never lists a path that MANIFEST.copy also ships', () => {
  const shipped = new Set(MANIFEST.copy);
  const overlap = (MANIFEST.exclude ?? []).filter((filePath) => shipped.has(filePath));
  assert.deepEqual(overlap, []);
});
