// Prepare and validate release versions before committing them and tagging the release.
// `checkInstalled` resolves to the installed-package check's exit status.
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

export async function releaseRepo({ repoRoot, bumpType, message, checkInstalled }) {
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
  const originals = files.map((file) => readFileSync(path.join(repoRoot, file), 'utf8'));
  const pkg = JSON.parse(originals[0]);
  const lock = JSON.parse(originals[1]);
  pkg.version = version;
  lock.version = version;
  if (lock.packages?.['']) lock.packages[''].version = version;
  const prepared = [
    `${JSON.stringify(pkg, null, 2)}\n`,
    `${JSON.stringify(lock, null, 2)}\n`,
    `${tag}\n`,
  ];
  let validated = false;
  try {
    files.forEach((file, index) => writeFileSync(path.join(repoRoot, file), prepared[index]));
    if ((await checkInstalled()) !== 0) {
      return refusal(
        'Refusing to release: the installed-package check failed (npm run test:scripts:installed).',
      );
    }
    validated = true;
  } finally {
    if (!validated) {
      files.forEach((file, index) => writeFileSync(path.join(repoRoot, file), originals[index]));
    }
  }

  const tagMessage = `${tag}: ${message}`;
  git(['add', '--', ...files], repoRoot);
  git(['commit', '-m', `Release ${tag}`, '--', ...files], repoRoot);
  createAnnotatedTag(repoRoot, tag, tagMessage);
  return { ok: true, previousTag, tag, tagMessage };
}

function refusal(reason) {
  return { ok: false, reason };
}
