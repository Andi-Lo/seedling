// Seedling's, overwritten on every apply -- local edits are lost. Project changes go to .seed/scripts/lib/seed-structure-config.mjs.
// The structural check: which folders a branch has crowded and which top-level folders it has
// created. `structuralWarnings` is the pure decision; `checkBranchStructure` gathers its git facts
// for the two callers, seed-check-structure.mjs and seed-close.mjs.
import { existsSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { defaultBranch, git } from './seed-git.mjs';

export const STRUCTURE_CONFIG_PATH = '.seed/scripts/lib/seed-structure-config.mjs';

export const DEFAULT_STRUCTURE_CONFIG = { defaultLimit: 7, folderLimits: {}, exempt: [] };

function globToRegExp(glob) {
  let pattern = '';
  for (let i = 0; i < glob.length; i++) {
    const char = glob[i];
    if (glob.startsWith('/**', i) && i + 3 === glob.length) {
      pattern += '(?:/.*)?';
      i += 2;
    } else if (glob.startsWith('**/', i)) {
      pattern += '(?:.*/)?';
      i += 2;
    } else if (glob.startsWith('**', i)) {
      pattern += '.*';
      i += 1;
    } else if (char === '*') pattern += '[^/]*';
    else if (char === '?') pattern += '[^/]';
    else pattern += char.replace(/[.+^${}()|[\]\\]/g, '\\$&');
  }
  return new RegExp(`^${pattern}$`);
}

function folderOf(filePath) {
  const slash = filePath.lastIndexOf('/');
  return slash === -1 ? '.' : filePath.slice(0, slash);
}

// `addedFiles` are repo-relative, forward-slashed paths the branch added since its merge-base;
// `defaultBranchTopLevel` names the top-level folders the default branch already has.
export function structuralWarnings({ addedFiles, defaultBranchTopLevel, config }) {
  const { defaultLimit, folderLimits, exempt } = { ...DEFAULT_STRUCTURE_CONFIG, ...config };
  const exemptPatterns = exempt.map((entry) => globToRegExp(entry.glob));
  const isExempt = (folder) => exemptPatterns.some((pattern) => pattern.test(folder));

  const addedPerFolder = new Map();
  for (const filePath of addedFiles) {
    const folder = folderOf(filePath);
    addedPerFolder.set(folder, (addedPerFolder.get(folder) ?? 0) + 1);
  }

  const warnings = [];
  for (const [folder, count] of [...addedPerFolder].sort(([a], [b]) => a.localeCompare(b))) {
    const limit = folderLimits[folder] ?? defaultLimit;
    if (count > limit && !isExempt(folder)) {
      warnings.push(`${folder} holds ${count} files added on this branch (limit ${limit})`);
    }
  }

  const existing = new Set(defaultBranchTopLevel);
  const newTopLevel = new Set(
    addedFiles
      .filter((filePath) => filePath.includes('/'))
      .map((filePath) => filePath.split('/')[0]),
  );
  for (const folder of [...newTopLevel].sort()) {
    if (!existing.has(folder) && !isExempt(folder)) {
      warnings.push(`${folder}/ is a new top-level folder, absent on the default branch`);
    }
  }

  return warnings;
}

function lines(output) {
  return output.split('\n').filter(Boolean);
}

async function readStructureConfig(root) {
  const configFile = path.join(root, STRUCTURE_CONFIG_PATH);
  if (!existsSync(configFile)) return DEFAULT_STRUCTURE_CONFIG;
  const { STRUCTURE_CONFIG } = await import(pathToFileURL(configFile).href);
  return STRUCTURE_CONFIG ?? DEFAULT_STRUCTURE_CONFIG;
}

// Added files are those committed since the merge-base plus any untracked ones, so the check
// reads work in progress the same as committed work.
export async function checkBranchStructure(root) {
  const base = defaultBranch(root);
  if (!base) {
    return { error: 'could not determine the default branch (no origin/HEAD, main, or master)' };
  }

  const mergeBase = git(['merge-base', base, 'HEAD'], root).trim();
  const addedFiles = [
    ...lines(git(['diff', '--name-only', '--no-renames', '--diff-filter=A', mergeBase], root)),
    ...lines(git(['ls-files', '--others', '--exclude-standard'], root)),
  ];
  const defaultBranchTopLevel = lines(git(['ls-tree', '-d', '--name-only', base], root));
  const config = await readStructureConfig(root);
  return { base, warnings: structuralWarnings({ addedFiles, defaultBranchTopLevel, config }) };
}

export function formatStructureReport({ base, warnings }) {
  if (warnings.length === 0) return [`structure: no structural warnings against ${base}`];
  return [
    ...warnings.map((warning) => `structure warning: ${warning}`),
    'structure: resolve each before the Batch lands — restructure, or exempt the folder with a ' +
      `reason in ${STRUCTURE_CONFIG_PATH}.`,
  ];
}
