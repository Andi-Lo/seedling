/* eslint-disable */
// A lesson's Path trigger: the `paths` globs that say which files it is about.
import { globToRegExp } from '../../gate/structure/glob.mjs';

export function matchesPaths(paths, file) {
  return paths.some((glob) => globToRegExp(glob).test(file));
}

// A lesson is stale when it names files and the tree holds none of them. A lesson without
// `paths` makes no claim about the tree, so it is never stale.
export function isStale(paths, files) {
  if (paths.length === 0) return false;
  const patterns = paths.map(globToRegExp);
  return !files.some((file) => patterns.some((pattern) => pattern.test(file)));
}

// Marks each entry `stale`. `listFiles` runs only when some lesson has `paths`, so a log without
// triggers never lists the tree; a tree that cannot be listed marks nothing, so the lessons still
// reach the agent.
export function markStale(entries, listFiles) {
  const unmarked = () => entries.map((entry) => ({ ...entry, stale: false }));
  if (!entries.some((entry) => entry.paths.length > 0)) return unmarked();
  let files;
  try {
    files = listFiles();
  } catch {
    return unmarked();
  }
  return entries.map((entry) => ({ ...entry, stale: isStale(entry.paths, files) }));
}
