// The checks and the tagging step behind `npm run release`. Every refusal returns before
// `createAnnotatedTag`, so a refused release leaves the tag list unchanged and the next run
// computes the same version. `checkInstalled` resolves to the installed-package check's exit
// status.
import { currentBranch } from './reap.mjs';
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
  if ((await checkInstalled()) !== 0) {
    return refusal(
      'Refusing to release: the installed-package check failed (npm run test:scripts:installed).',
    );
  }

  const tag = formatVersion(bumpVersion(latestVersion(repoRoot), bumpType));
  const tagMessage = `${tag}: ${message}`;
  createAnnotatedTag(repoRoot, tag, tagMessage);
  return { ok: true, tag, tagMessage };
}

function refusal(reason) {
  return { ok: false, reason };
}
