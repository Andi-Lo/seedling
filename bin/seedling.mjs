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
for (const filePath of result.toMerge) {
  console.log(`merged   ${filePath}  (three-way merge — review with git diff)`);
}
for (const filePath of result.skip) {
  console.log(`skipped  ${filePath}  (locally edited — review manually)`);
}
if (result.mergePackageJson) console.log('merged   package.json (scripts/devDependencies)');

if (result.toMerge.length > 0) {
  console.log(
    `\n${result.toMerge.length} file(s) merged automatically — review the diff before committing.`,
  );
}

if (result.skip.length > 0) {
  console.log(`\n${result.skip.length} file(s) skipped because they were edited locally.`);
}

if (result.mergeEngineUnavailable) {
  console.error('');
  console.error('warning: git merge-file could not be run (git not found on PATH) — files that');
  console.error('         could otherwise have been merged were skipped instead. Install git and');
  console.error('         re-run to enable automatic three-way merges.');
}

if (result.brokenImports.length > 0) {
  console.error('');
  for (const { importer, dependency } of result.brokenImports) {
    console.error(`error: wrote ${importer}, which imports ${dependency} — but that file was`);
    console.error(`       skipped as locally edited and may not satisfy the new imports.`);
  }
  console.error('');
  console.error('To bring a skipped file back under automatic updates, copy it verbatim out of');
  console.error(
    'node_modules/seedling (see "Updating later" in the seedling README), then re-run: npx seedling apply',
  );
  process.exit(1);
}
