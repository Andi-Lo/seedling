import { readFileSync, writeFileSync, mkdirSync, existsSync, mkdtempSync, rmSync } from 'node:fs';
import { createHash } from 'node:crypto';
import os from 'node:os';
import path from 'node:path';
import { listFilesRecursive, writeFile, buildDist } from './dist-build.mjs';

export const VERSION_MARKER_FILE = '.seedling-version';

/**
 * Pure planning step: given the list of files `dist/` ships, the paths already present
 * in the target repo, and a `classify(path)` callback that reports whether an existing
 * target file matches what seedling last applied there (`matchesLastApplied`), already
 * equals the incoming dist content despite a stale marker entry (`matchesIncoming`),
 * or was edited locally, decides what to create, what's safe to update, what to repair
 * (resync the marker without changing content), and what to skip. `package.json` never
 * goes through this generic file plan — it's always merged by a dedicated step instead.
 */
export function planApply(distFiles, targetState, classify) {
  const plan = { toCreate: [], toUpdate: [], toRepair: [], skip: [], mergePackageJson: false };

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
    else if (status === 'matchesIncoming') plan.toRepair.push(filePath);
    else if (status === 'locallyEdited') plan.skip.push(filePath);
  }

  return plan;
}

function sha256(content) {
  return createHash('sha256').update(content).digest('hex');
}

// CRLF→LF at the byte level, no decoding — a NUL byte means binary, returned untouched.
// Windows tooling routinely leaves CRLF working trees that git's own `text=auto` calls
// clean; a line-ending-only difference is therefore not a local edit.
function normalizeEol(content) {
  if (content.includes(0x00) || !content.includes(0x0d)) return content;
  const out = Buffer.allocUnsafe(content.length);
  let length = 0;
  for (let i = 0; i < content.length; i++) {
    if (content[i] === 0x0d && content[i + 1] === 0x0a) continue;
    out[length++] = content[i];
  }
  return out.subarray(0, length);
}

// The one hash used for classification and marker recording. Shipped content is LF, so
// this equals the raw sha256 for everything seedling writes — markers recorded before
// normalization existed stay valid without migration.
function contentHash(content) {
  return sha256(normalizeEol(content));
}

// The two shapes a static relative dependency takes in this codebase's .mjs files:
// `import … from './x.mjs'` / `export … from './x.mjs'` (FROM_RE, which also spans
// multi-line import lists) and the bare side-effect form `import './x.mjs'`.
const FROM_RE = /\bfrom\s+['"](\.\.?\/[^'"]+)['"]/g;
const BARE_IMPORT_RE = /(?:^|[;\s])import\s+['"](\.\.?\/[^'"]+)['"]/g;

export function relativeImportSpecifiers(source) {
  const specifiers = [];
  for (const re of [FROM_RE, BARE_IMPORT_RE]) {
    for (const match of source.matchAll(re)) specifiers.push(match[1]);
  }
  return specifiers;
}

/**
 * Pure guard: among the .mjs files apply wrote, finds relative static imports that
 * resolve to a file apply knowingly left stale (skipped as locally edited). A written
 * file depending on a stale one is how two releases in a row broke a consumer at
 * import time with apply reporting success — the skip itself is legitimate, but it
 * must not stay silent when something apply just wrote depends on it. Imports that
 * resolve anywhere outside the skip list (consumer-owned paths included) are none of
 * apply's business.
 */
export function unsatisfiedImports({ writtenFiles, skippedFiles, readDistFile }) {
  const skipped = new Set(skippedFiles);
  if (skipped.size === 0) return [];
  const violations = [];
  for (const importer of writtenFiles) {
    if (!importer.endsWith('.mjs')) continue;
    for (const specifier of relativeImportSpecifiers(readDistFile(importer))) {
      const dependency = path.posix.join(path.posix.dirname(importer), specifier);
      if (skipped.has(dependency)) violations.push({ importer, dependency });
    }
  }
  return violations;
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
    const current = contentHash(readFileSync(path.join(targetDir, filePath)));
    if (marker.files[filePath] === current) return 'matchesLastApplied';
    const incoming = contentHash(readFileSync(path.join(distDir, filePath)));
    return current === incoming ? 'matchesIncoming' : 'locallyEdited';
  };

  const plan = planApply(distFiles, targetState, classify);

  plan.brokenImports = unsatisfiedImports({
    writtenFiles: [...plan.toCreate, ...plan.toUpdate, ...plan.toRepair],
    skippedFiles: plan.skip,
    readDistFile: (filePath) => readFileSync(path.join(distDir, filePath), 'utf8'),
  });

  if (dryRun) {
    return plan;
  }

  // The marker is rewritten after every file write, not once at the end: an apply
  // interrupted mid-run (a throw in the package.json merge, a locked file, Ctrl+C)
  // must not leave already-written files recorded under their previous hashes, or
  // every later run misreads them as locally edited and skips them forever.
  const files = { ...marker.files };
  const record = (filePath, checksum) => {
    files[filePath] = checksum;
    writeVersionMarker(targetDir, { ref, appliedAt: new Date().toISOString(), files });
  };

  for (const filePath of [...plan.toCreate, ...plan.toUpdate, ...plan.toRepair]) {
    const content = readFileSync(path.join(distDir, filePath));
    writeFile(path.join(targetDir, filePath), content);
    record(filePath, contentHash(content));
  }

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
    record('package.json', contentHash(Buffer.from(mergedContent)));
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
