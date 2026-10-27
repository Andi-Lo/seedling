#!/usr/bin/env node
// Seedling's, overwritten on every apply -- local edits are lost. Project changes go to .seed/scripts/lib/seed-structure-config.mjs.
// Prints the structural check's warnings for the current branch. Never fails on a warning: work
// in progress may pass through an over-limit state, and the Batch review is where one blocks.
import { existsSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { defaultBranch, git, repoRoot } from './lib/seed-git.mjs';
import { structuralWarnings } from './lib/seed-structure.mjs';

const CONFIG_PATH = '.seed/scripts/lib/seed-structure-config.mjs';

function fail(message) {
  console.error(`seed:check-structure: ${message}`);
  process.exitCode = 1;
}

function lines(output) {
  return output.split('\n').filter(Boolean);
}

async function readConfig(root) {
  const configFile = path.join(root, CONFIG_PATH);
  if (!existsSync(configFile)) return undefined;
  return (await import(pathToFileURL(configFile).href)).STRUCTURE_CONFIG;
}

// Added files are those committed or staged since the merge-base, plus untracked ones, so the
// check reads work in progress the same as committed work.
async function main() {
  const root = repoRoot(process.cwd());
  if (!root) return fail('not a git repository');

  const base = defaultBranch(root);
  if (!base)
    return fail('could not determine the default branch (no origin/HEAD, main, or master)');

  const mergeBase = git(['merge-base', base, 'HEAD'], root).trim();
  const warnings = structuralWarnings({
    addedFiles: [
      ...lines(git(['diff', '--name-only', '--no-renames', '--diff-filter=A', mergeBase], root)),
      ...lines(git(['ls-files', '--others', '--exclude-standard'], root)),
    ],
    defaultBranchTopLevel: lines(git(['ls-tree', '-d', '--name-only', base], root)),
    config: await readConfig(root),
  });

  if (warnings.length === 0) {
    console.log(`structure: no structural warnings against ${base}`);
    return;
  }
  for (const warning of warnings) console.log(`structure warning: ${warning}`);
  console.log(
    'structure: resolve each before the Batch lands — restructure, or exempt the folder with a ' +
      `reason in ${CONFIG_PATH}.`,
  );
}

await main();
