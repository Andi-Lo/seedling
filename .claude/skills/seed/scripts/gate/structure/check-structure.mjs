#!/usr/bin/env node
/* eslint-disable */
// Prints the structural check's warnings and notes for the current branch. Never fails on
// either: work in progress may pass through an over-limit state, and the Batch review is where a
// warning blocks.
import { existsSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { defaultBranch, git, repoRoot } from '../../tracker/git.mjs';
import { CONSUMER_CONFIG_PATH, readConsumerConfig } from '../config.mjs';
import { structuralFindings } from './structure.mjs';

function fail(message) {
  console.error(`seed:check-structure: ${message}`);
  process.exitCode = 1;
}

// Every path list is read with `-z`: without it, `core.quotePath` quotes and escapes any
// non-ASCII name.
function paths(output) {
  return output.split('\0').filter(Boolean);
}

// One folder's direct files, never the whole tree, so the output stays small in any repo. Each
// record reads `<mode> <type> <object>\t<path>`; only blobs are files.
function filesAt(commit, folder, root) {
  const pathspec = folder === '.' ? [] : ['--', `${folder}/`];
  return paths(git(['ls-tree', '-z', commit, ...pathspec], root))
    .map((record) => record.split('\t'))
    .filter(([meta]) => meta.split(' ')[1] === 'blob')
    .map(([, filePath]) => filePath.slice(filePath.lastIndexOf('/') + 1));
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
  // Exact names, not existsSync: a case-insensitive filesystem still finds a case-renamed file
  // under its old name.
  const listings = new Map();
  const namesOnDisk = (folder) => {
    if (!listings.has(folder)) {
      const absolute = path.join(root, folder);
      listings.set(folder, new Set(existsSync(absolute) ? readdirSync(absolute) : []));
    }
    return listings.get(folder);
  };
  const { warnings, notes } = structuralFindings({
    addedFiles: [
      ...paths(
        git(['diff', '-z', '--name-only', '--no-renames', '--diff-filter=A', mergeBase], root),
      ),
      ...paths(git(['ls-files', '-z', '--others', '--exclude-standard'], root)),
    ],
    baseFiles: (folder) => filesAt(mergeBase, folder, root),
    exists: (relativePath) =>
      namesOnDisk(path.dirname(relativePath)).has(path.basename(relativePath)),
    defaultBranchTopLevel: paths(git(['ls-tree', '-z', '-d', '--name-only', base], root)),
    config: readConsumerConfig(root).structure,
  });

  if (warnings.length === 0) {
    console.log(`structure: no structural warnings against ${base}`);
  } else {
    for (const warning of warnings) console.log(`structure warning: ${warning}`);
    console.log(
      'structure: resolve each warning before the Batch lands — restructure, splitting a folder ' +
        'past its limit by sub-concern, or exempt the folder with a reason under "structure" in ' +
        `${CONSUMER_CONFIG_PATH} when the user asks.`,
    );
  }
  if (notes.length > 0) {
    for (const note of notes) console.log(`structure note: ${note}`);
    console.log(
      'structure: a note never blocks — suggest an Issue that splits each folder in the end report, and ' +
        'never reformat, collapse or shuttle code to get under the limit.',
    );
  }
}

await main();
