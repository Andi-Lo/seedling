#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { applyFromSource } from '../scripts/lib/dist-apply.mjs';

const packageRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/**
 * Reads the git ref pinned in the consumer's own `"seedling": "github:<owner>/seedling#<ref>"`
 * dependency entry. Deliberately doesn't shell out to `git` inside the installed package —
 * npm strips `.git` from a git dependency's installed tree, so there's nothing to describe.
 */
function resolveRef(targetDir) {
  try {
    const pkg = JSON.parse(readFileSync(path.join(targetDir, 'package.json'), 'utf8'));
    const spec = pkg.dependencies?.seedling ?? pkg.devDependencies?.seedling;
    const hashIndex = spec?.lastIndexOf('#') ?? -1;
    if (hashIndex !== -1) return spec.slice(hashIndex + 1);
  } catch {
    // fall through to 'unknown'
  }
  return 'unknown';
}

const [, , command] = process.argv;

if (command !== 'apply') {
  console.error('Usage: seedling apply');
  process.exit(1);
}

const targetDir = process.cwd();

const result = applyFromSource({
  packageRoot,
  targetDir,
  ref: resolveRef(targetDir),
});

for (const filePath of result.toCreate) console.log(`created  ${filePath}`);
for (const filePath of result.toUpdate) console.log(`updated  ${filePath}`);
for (const filePath of result.toRepair) {
  console.log(`repaired ${filePath}  (already current — version marker resynced)`);
}
for (const filePath of result.skip) {
  console.log(`skipped  ${filePath}  (locally edited — review manually)`);
}
if (result.mergePackageJson) console.log('merged   package.json (scripts/devDependencies)');

if (result.skip.length > 0) {
  console.log(`\n${result.skip.length} file(s) skipped because they were edited locally.`);
}
