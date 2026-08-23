import { readFileSync, writeFileSync, mkdirSync, existsSync, mkdtempSync, rmSync } from 'node:fs';
import { createHash } from 'node:crypto';
import os from 'node:os';
import path from 'node:path';
import { listFilesRecursive, writeFile, buildDist } from './dist-build.mjs';

export const VERSION_MARKER_FILE = '.seedling-version';

/**
 * Pure planning step: given the list of files `dist/` ships, the paths already present
 * in the target repo, and a `classify(path)` callback that reports whether an existing
 * target file matches what seedling last applied there or was edited locally, decides
 * what to create, what's safe to update, and what to skip. `package.json` never goes
 * through this generic file plan — it's always merged by a dedicated step instead.
 */
export function planApply(distFiles, targetState, classify) {
  const plan = { toCreate: [], toUpdate: [], skip: [], mergePackageJson: false };

  for (const filePath of distFiles) {
    if (filePath === 'package.json') {
      plan.mergePackageJson = true;
      continue;
    }

    if (!targetState.includes(filePath)) {
      plan.toCreate.push(filePath);
      continue;
    }

    const status = classify(filePath);
    if (status === 'matchesLastApplied') plan.toUpdate.push(filePath);
    else if (status === 'locallyEdited') plan.skip.push(filePath);
  }

  return plan;
}

function sha256(content) {
  return createHash('sha256').update(content).digest('hex');
}

function readVersionMarker(targetDir) {
  const markerPath = path.join(targetDir, VERSION_MARKER_FILE);
  if (!existsSync(markerPath)) {
    return { ref: null, appliedAt: null, files: {} };
  }
  return JSON.parse(readFileSync(markerPath, 'utf8'));
}

function writeVersionMarker(targetDir, marker) {
  writeFileSync(path.join(targetDir, VERSION_MARKER_FILE), JSON.stringify(marker, null, 2) + '\n');
}

/**
 * Pure merge step: adds/updates only the keys in `mergeKeys` (typically `scripts` and
 * `devDependencies`) from `distFragment` into `targetPackageJson`, leaving every other
 * key — and any key within a merged object that seedling doesn't own — untouched.
 */
export function mergePackageJson(targetPackageJson, distFragment, mergeKeys) {
  const merged = { ...targetPackageJson };
  for (const key of mergeKeys) {
    if (distFragment[key] === undefined) continue;
    merged[key] = { ...(targetPackageJson[key] ?? {}), ...distFragment[key] };
  }
  return merged;
}

export function applyDist({ distDir, targetDir, ref = null, dryRun = false } = {}) {
  if (!distDir || !targetDir) {
    throw new Error('applyDist requires both distDir and targetDir');
  }
  if (!existsSync(distDir)) {
    throw new Error(`dist directory does not exist: ${distDir}`);
  }

  mkdirSync(targetDir, { recursive: true });

  const distFiles = listFilesRecursive(distDir);
  const marker = readVersionMarker(targetDir);

  const targetState = distFiles.filter(
    (filePath) => filePath !== 'package.json' && existsSync(path.join(targetDir, filePath)),
  );

  const classify = (filePath) => {
    const current = sha256(readFileSync(path.join(targetDir, filePath)));
    return marker.files[filePath] === current ? 'matchesLastApplied' : 'locallyEdited';
  };

  const plan = planApply(distFiles, targetState, classify);

  if (dryRun) {
    return plan;
  }

  const writtenChecksums = {};
  for (const filePath of [...plan.toCreate, ...plan.toUpdate]) {
    const content = readFileSync(path.join(distDir, filePath));
    writeFile(path.join(targetDir, filePath), content);
    writtenChecksums[filePath] = sha256(content);
  }

  let mergedPackageJsonChecksum;
  if (plan.mergePackageJson) {
    const distFragment = JSON.parse(readFileSync(path.join(distDir, 'package.json'), 'utf8'));
    const targetPackageJsonPath = path.join(targetDir, 'package.json');
    const targetPackageJson = existsSync(targetPackageJsonPath)
      ? JSON.parse(readFileSync(targetPackageJsonPath, 'utf8'))
      : {};
    const merged = mergePackageJson(targetPackageJson, distFragment, [
      'scripts',
      'devDependencies',
    ]);
    const mergedContent = JSON.stringify(merged, null, 2) + '\n';
    writeFile(targetPackageJsonPath, mergedContent);
    mergedPackageJsonChecksum = sha256(mergedContent);
  }

  const files = { ...marker.files, ...writtenChecksums };
  if (mergedPackageJsonChecksum) {
    files['package.json'] = mergedPackageJsonChecksum;
  }

  writeVersionMarker(targetDir, { ref, appliedAt: new Date().toISOString(), files });

  return plan;
}

/**
 * Builds `dist/` fresh into a scratch temp dir from `packageRoot`'s own source tree, then
 * applies it — so `apply` never depends on a pre-built `dist/` already sitting on disk
 * (which previously required npm's `prepare` lifecycle script to have run first).
 */
export function applyFromSource({
  packageRoot,
  targetDir,
  ref = null,
  dryRun = false,
  manifest,
} = {}) {
  if (!packageRoot) {
    throw new Error('applyFromSource requires packageRoot');
  }

  const tempRoot = mkdtempSync(path.join(os.tmpdir(), 'seedling-dist-'));
  try {
    const distDir = path.join(tempRoot, 'dist');
    buildDist({ sourceDir: packageRoot, outDir: distDir, manifest });
    return applyDist({ distDir, targetDir, ref, dryRun });
  } finally {
    rmSync(tempRoot, { recursive: true, force: true });
  }
}
