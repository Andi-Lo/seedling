// Seedling's, overwritten on every apply -- local edits are lost. Project changes go to .seed/scripts/lib/seed-structure-config.mjs.
// The structural check's decision: which folders a branch has crowded and which top-level folders
// it has created. Pure — seed-check-structure.mjs gathers the git facts and prints the result.

const DEFAULT_STRUCTURE_CONFIG = { defaultLimit: 7, folderLimits: {}, exempt: [] };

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
  const hasReason = (entry) => Boolean(entry.reason?.trim());
  const exemptPatterns = exempt.filter(hasReason).map((entry) => globToRegExp(entry.glob));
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

  for (const entry of exempt.filter((entry) => !hasReason(entry))) {
    warnings.push(`the exemption for ${entry.glob} gives no reason, so it exempts nothing`);
  }

  return warnings;
}
