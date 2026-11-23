/* eslint-disable */
// The structural check's decision: which folders a branch has taken past their limit, which it
// added to while they were already past it, and which top-level folders it has created. Pure —
// check-structure.mjs gathers the git and filesystem facts and prints the result.
import { globToRegExp } from './glob.mjs';

const DEFAULT_STRUCTURE_CONFIG = { defaultLimit: 7, folderLimits: {}, exempt: [] };

function folderOf(filePath) {
  const slash = filePath.lastIndexOf('/');
  return slash === -1 ? '.' : filePath.slice(0, slash);
}

function joinPath(folder, name) {
  return folder === '.' ? name : `${folder}/${name}`;
}

function ancestorsBelowRoot(folder) {
  const ancestors = [];
  for (
    let slash = folder.lastIndexOf('/');
    slash !== -1;
    slash = folder.lastIndexOf('/', slash - 1)
  ) {
    ancestors.push(folder.slice(0, slash));
  }
  return ancestors;
}

// The folders whose entries the branch grew: each added file's own folder, and each ancestor
// that gains a new subfolder from it. The root is never one: tool configuration crowds nearly
// every repository root past any limit, and the new-top-level-folder warning guards it.
function foldersGrown(addedFiles, baseEntries) {
  const grown = new Set();
  for (const filePath of addedFiles) {
    const folder = folderOf(filePath);
    if (folder !== '.') grown.add(folder);
    for (const ancestor of ancestorsBelowRoot(folder)) {
      const entry = filePath.slice(ancestor.length + 1).split('/')[0];
      if (!baseEntries(ancestor).includes(entry)) grown.add(ancestor);
    }
  }
  return [...grown].sort((a, b) => a.localeCompare(b));
}

function memoized(lookup) {
  const cache = new Map();
  return (key) => {
    if (!cache.has(key)) cache.set(key, lookup(key));
    return cache.get(key);
  };
}

// A folder's entries are its direct children, files and subfolders alike, so grouping files
// into sub-concern folders lowers the count.
function entriesAfterBranch({ folder, addedFiles, baseEntries, exists }) {
  const prefix = joinPath(folder, '');
  const candidates = new Set(baseEntries(folder));
  for (const filePath of addedFiles) {
    if (filePath.startsWith(prefix)) candidates.add(filePath.slice(prefix.length).split('/')[0]);
  }
  return [...candidates].filter((name) => exists(joinPath(folder, name))).length;
}

// `addedFiles` are repo-relative, forward-slashed paths the branch added since its merge-base.
// `baseEntries(folder)` names a folder's direct entries at the merge-base; `exists(path)` says
// whether a repo-relative path is on disk now. `defaultBranchTopLevel` names the top-level
// folders the default branch already has.
export function structuralFindings({
  addedFiles,
  baseEntries: listBaseEntries,
  exists,
  defaultBranchTopLevel,
  config,
}) {
  const baseEntries = memoized(listBaseEntries);
  const { defaultLimit, folderLimits, exempt } = { ...DEFAULT_STRUCTURE_CONFIG, ...config };
  const hasReason = (entry) => Boolean(entry.reason?.trim());
  const exemptPatterns = exempt.filter(hasReason).map((entry) => globToRegExp(entry.glob));
  const isExempt = (folder) => exemptPatterns.some((pattern) => pattern.test(folder));

  const warnings = [];
  const notes = [];
  for (const folder of foldersGrown(addedFiles, baseEntries).filter(
    (folder) => !isExempt(folder),
  )) {
    const limit = folderLimits[folder] ?? defaultLimit;
    const before = baseEntries(folder).length;
    const after = entriesAfterBranch({ folder, addedFiles, baseEntries, exists });
    if (after <= limit) continue;
    if (before > limit) {
      notes.push(
        `${folder} holds ${after} entries (limit ${limit}), already past it at the merge-base with ${before}`,
      );
    } else {
      warnings.push(`${folder} holds ${after} entries (limit ${limit}), past it on this branch`);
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

  for (const entry of exempt.filter((entry) => !hasReason(entry))) {
    warnings.push(`the exemption for ${entry.glob} gives no reason, so it exempts nothing`);
  }

  return { warnings, notes };
}
