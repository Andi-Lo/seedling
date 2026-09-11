// Seedling's, overwritten on every apply -- local edits are lost. Project changes go to CLAUDE.md.
// Pure logic for `npm run release` -- computing the next semver tag from the repo's existing
// `vX.Y.Z` tags and formatting the annotated-tag message the README's "Releasing" section
// documents (`vX.Y.Z: <what changed>`). Git plumbing shared with `npm run reap` lives in
// ./reap.mjs; this module only adds what's specific to tagging a release.
import { git } from './reap.mjs';

export const BUMP_TYPES = ['major', 'minor', 'patch'];

const TAG_PATTERN = /^v(\d+)\.(\d+)\.(\d+)$/;

export function parseVersionTag(tag) {
  const match = TAG_PATTERN.exec(tag);
  if (!match) return null;
  const [, major, minor, patch] = match;
  return { major: Number(major), minor: Number(minor), patch: Number(patch) };
}

export function formatVersion({ major, minor, patch }) {
  return `v${major}.${minor}.${patch}`;
}

// Returns the highest `vX.Y.Z` tag reachable in `cwd`, or null if none exist yet.
export function latestVersion(cwd) {
  const tags = git(['tag', '-l', 'v*'], cwd)
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map(parseVersionTag)
    .filter(Boolean);

  if (tags.length === 0) return null;

  return tags.reduce((highest, current) => {
    if (current.major !== highest.major) return current.major > highest.major ? current : highest;
    if (current.minor !== highest.minor) return current.minor > highest.minor ? current : highest;
    return current.patch > highest.patch ? current : highest;
  });
}

export function bumpVersion(current, bumpType) {
  if (!BUMP_TYPES.includes(bumpType)) {
    throw new Error(`Invalid bump type "${bumpType}" -- must be one of: ${BUMP_TYPES.join(', ')}`);
  }
  const { major, minor, patch } = current ?? { major: 0, minor: 0, patch: 0 };
  if (bumpType === 'major') return { major: major + 1, minor: 0, patch: 0 };
  if (bumpType === 'minor') return { major, minor: minor + 1, patch: 0 };
  return { major, minor, patch: patch + 1 };
}

export function isWorkingTreeClean(cwd) {
  return git(['status', '--porcelain'], cwd).trim() === '';
}

export function createAnnotatedTag(cwd, tag, message) {
  git(['tag', '-a', tag, '-m', message], cwd);
}
