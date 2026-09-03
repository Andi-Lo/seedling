import { readFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { listFilesRecursive } from './dist-build.mjs';
import {
  readVersionMarker,
  writeVersionMarker,
  readBaseBlob,
  writeBaseBlob,
  contentHash,
  withBuiltDist,
} from './dist-apply.mjs';

// Windows lets a CLI argument arrive with backslashes; every dist path this module works
// with is forward-slash (see dist-build.mjs's listFilesRecursive), same normalization
// dist-apply.mjs's toDistPath applies to apply's own path arguments.
function toDistPath(filePath) {
  return filePath.split('\\').join('/');
}

/**
 * Records the currently installed dist content (built from `distDir`, the same "installed"
 * snapshot `applyDist` classifies against) as both marker hash and base blob for legacy
 * files a consumer's marker never recorded — see .seed/issues/apply-ownership/spec.md,
 * stories 13-15. Never touches the target file itself; only the marker and the base store
 * change.
 *
 * `paths` (explicitly named) are recorded whenever eligible, regardless of whether their
 * content matches the installed version — naming a path is what makes that safe (see the
 * `--matching` contrast below). A named path seedling doesn't ship, or one absent from the
 * target, is reported in `errors` and nothing is recorded for it. A named path that's
 * already fully backfilled (a marker entry with a base blob already on disk) is a no-op —
 * idempotent, not reported as an error or a fresh recording.
 *
 * `matching: true` additionally walks every *marker-less* shipped path present in the
 * target (skipping anything already handled via `paths`) and records it only when its
 * target content hashes equal to the installed content; a path that differs is refused and
 * named in `refused` rather than recorded, so it isn't silently claimed as seedling's.
 *
 * Returns `{ recorded, refused, errors }`: `recorded` and `refused` are path lists,
 * `errors` is `{ path, message }` entries.
 */
export function backfillBase({ distDir, targetDir, paths = [], matching = false }) {
  if (!distDir || !targetDir) {
    throw new Error('backfillBase requires both distDir and targetDir');
  }

  const distFiles = listFilesRecursive(distDir).filter((filePath) => filePath !== 'package.json');
  const shipped = new Set(distFiles);
  const marker = readVersionMarker(targetDir);
  const files = { ...marker.files };

  const recorded = [];
  const refused = [];
  const errors = [];
  let wrote = false;

  // Mirrors applyDist's own record(): writes the marker after every recording, not once at
  // the end, so a run interrupted partway through never leaves an already-written base blob
  // unrecorded in the marker. A path that already carries a marker hash (the memory-marker
  // case: recorded once, its blob since lost) keeps that exact hash — only the blob is
  // written — so this never overwrites an existing entry the ticket says to leave as it was;
  // a marker-less path gets a fresh hash of the installed content, same as ever.
  const record = (filePath) => {
    const content = readFileSync(path.join(distDir, filePath));
    const existingHash = files[filePath];
    const hash = existingHash !== undefined ? existingHash : contentHash(content);
    if (existingHash === undefined) files[filePath] = hash;
    writeBaseBlob(targetDir, hash, content);
    wrote = true;
    writeVersionMarker(targetDir, { ...marker, files });
    recorded.push(filePath);
  };

  const handled = new Set();

  for (const rawPath of paths) {
    const filePath = toDistPath(rawPath);
    if (handled.has(filePath)) continue;
    handled.add(filePath);

    if (!shipped.has(filePath)) {
      errors.push({ path: filePath, message: `seedling does not ship ${filePath}` });
      continue;
    }
    if (!existsSync(path.join(targetDir, filePath))) {
      errors.push({ path: filePath, message: `${filePath} is not in your tree` });
      continue;
    }

    const recordedHash = files[filePath];
    const alreadyBackfilled =
      recordedHash !== undefined && readBaseBlob(targetDir, recordedHash) !== null;
    if (alreadyBackfilled) continue;

    record(filePath);
  }

  if (matching) {
    for (const filePath of distFiles) {
      if (handled.has(filePath)) continue;
      if (files[filePath] !== undefined) continue; // only marker-less paths are in scope
      if (!existsSync(path.join(targetDir, filePath))) continue; // not in the target — none of this command's business

      const targetContent = readFileSync(path.join(targetDir, filePath));
      const installedContent = readFileSync(path.join(distDir, filePath));
      if (contentHash(targetContent) === contentHash(installedContent)) {
        record(filePath);
      } else {
        refused.push(filePath);
      }
    }
  }

  if (!wrote) {
    // Nothing to record — leave the marker exactly as it was, no rewrite, no timestamp bump.
  }

  return { recorded, refused, errors };
}

/**
 * Builds `dist/` from `packageRoot` (see `withBuiltDist`) — the currently installed
 * seedling, the same "installed" snapshot the README tells a consumer to backfill from
 * before bumping the pinned tag — and runs `backfillBase` against it.
 */
export function backfillFromSource({ packageRoot, targetDir, paths, matching, manifest } = {}) {
  if (!packageRoot) {
    throw new Error('backfillFromSource requires packageRoot');
  }

  return withBuiltDist({ packageRoot, manifest }, (distDir) =>
    backfillBase({ distDir, targetDir, paths, matching }),
  );
}
