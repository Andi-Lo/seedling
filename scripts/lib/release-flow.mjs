// Bumps the release versions, commits them, and tags the release.
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { currentBranch, git } from './reap.mjs';
import {
  bumpVersion,
  createAnnotatedTag,
  formatVersion,
  isWorkingTreeClean,
  latestVersion,
} from './release.mjs';

export function releaseRepo({ repoRoot, bumpType, message }) {
  const branch = currentBranch(repoRoot);
  if (branch !== 'master') {
    return refusal(`Refusing to release from branch "${branch}" -- switch to master first.`);
  }
  if (!isWorkingTreeClean(repoRoot)) {
    return refusal('Refusing to release with a dirty working tree -- commit or stash first.');
  }
  const previous = latestVersion(repoRoot);
  const previousTag = previous ? formatVersion(previous) : null;
  const tag = formatVersion(bumpVersion(previous, bumpType));
  const version = tag.slice(1);
  const files = ['package.json', 'package-lock.json', '.claude/skills/seed/VERSION'];
  const read = (file) => readFileSync(path.join(repoRoot, file), 'utf8');
  const pkg = JSON.parse(read(files[0]));
  const lock = JSON.parse(read(files[1]));
  pkg.version = version;
  lock.version = version;
  if (lock.packages?.['']) lock.packages[''].version = version;
  const prepared = [
    `${JSON.stringify(pkg, null, 2)}\n`,
    `${JSON.stringify(lock, null, 2)}\n`,
    `${tag}\n`,
  ];
  files.forEach((file, index) => writeFileSync(path.join(repoRoot, file), prepared[index]));

  const tagMessage = `${tag}: ${message}`;
  git(['add', '--', ...files], repoRoot);
  git(['commit', '-m', `Release ${tag}`, '--', ...files], repoRoot);
  createAnnotatedTag(repoRoot, tag, tagMessage);
  return { ok: true, previousTag, tag, tagMessage };
}

function refusal(reason) {
  return { ok: false, reason };
}
