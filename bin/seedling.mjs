#!/usr/bin/env node
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { applyDist } from '../scripts/lib/dist-apply.mjs';

const packageRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function resolveRef() {
  try {
    return execFileSync('git', ['-C', packageRoot, 'describe', '--tags', '--always'], {
      encoding: 'utf8',
    }).trim();
  } catch {
    return 'unknown';
  }
}

const [, , command] = process.argv;

if (command !== 'apply') {
  console.error('Usage: seedling apply');
  process.exit(1);
}

const result = applyDist({
  distDir: path.join(packageRoot, 'dist'),
  targetDir: process.cwd(),
  ref: resolveRef(),
});

for (const filePath of result.toCreate) console.log(`created  ${filePath}`);
for (const filePath of result.toUpdate) console.log(`updated  ${filePath}`);
for (const filePath of result.skip) {
  console.log(`skipped  ${filePath}  (locally edited — review manually)`);
}
if (result.mergePackageJson) console.log('merged   package.json (scripts/devDependencies)');

if (result.skip.length > 0) {
  console.log(`\n${result.skip.length} file(s) skipped because they were edited locally.`);
}
