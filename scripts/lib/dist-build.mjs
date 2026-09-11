// Seedling's, overwritten on every apply -- local edits are lost. Project changes go to CLAUDE.md.
import { readFileSync, writeFileSync, mkdirSync, copyFileSync, readdirSync, rmSync } from 'node:fs';
import path from 'node:path';
import { MANIFEST } from './dist-manifest.mjs';

// `.DS_Store` is macOS Finder cruft, gitignored and never content — excluding it here keeps
// it out of every walk consumer at once: the dist tree shipped to a consumer, `copyTree`, and
// the skills mirror's diff (where a stray `.DS_Store` under `.claude/skills/` would otherwise
// register as an `extra` file and fail the mirror check on any macOS checkout).
const DEFAULT_WALK_EXCLUDES = new Set(['node_modules', '.git', 'dist', '.DS_Store']);

/**
 * Recursively lists every file under `dir`, returning paths relative to `dir` with
 * forward slashes, skipping node_modules/.git/dist and macOS `.DS_Store` cruft.
 */
export function listFilesRecursive(dir, baseDir = dir) {
  const entries = readdirSync(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    if (DEFAULT_WALK_EXCLUDES.has(entry.name)) continue;
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...listFilesRecursive(fullPath, baseDir));
    } else {
      files.push(path.relative(baseDir, fullPath).split(path.sep).join('/'));
    }
  }
  return files;
}

/**
 * Files under `monitoredDirs` that no manifest tier accounts for. Every tier counts as
 * coverage, not just `copy` and `exclude` — a path can equally be a `stub` or sit inside a
 * `directories` tree.
 *
 * @param {string[]} filePaths repo-relative, forward-slash paths; pass tracked files only,
 *   since a generated artifact is not a manifest candidate.
 * @returns {string[]} the unaccounted paths, in the order given
 */
export function unaccountedManifestFiles(manifest, filePaths, monitoredDirs) {
  const accounted = new Set([
    ...manifest.copy,
    ...(manifest.exclude ?? []),
    ...Object.keys(manifest.stub ?? {}),
  ]);
  const shippedTrees = (manifest.directories ?? []).map((entry) => `${entry.from}/`);

  const isMonitored = (filePath) =>
    monitoredDirs.some((dir) => filePath === dir || filePath.startsWith(`${dir}/`));

  return filePaths
    .filter(isMonitored)
    .filter(
      (filePath) =>
        !accounted.has(filePath) && !shippedTrees.some((root) => filePath.startsWith(root)),
    );
}

/**
 * Every harness-class path as it lands in a consumer's tree, as ignore-file glob patterns:
 * a `copy`-tier file's consumer path is the manifest path itself (no rename between source
 * and consumer tree), while a harness-class `directories` entry ships a whole tree at a
 * possibly-renamed `to` path, so its pattern covers everything under that root instead of
 * naming one file. Shared by the `.prettierignore`/`eslint.config.js` build-time transforms
 * below and by the tests that check every harness path is actually covered.
 */
export function harnessIgnorePatterns(manifest) {
  const filePatterns = manifest.classes?.harness ?? [];
  const directoryPatterns = (manifest.directories ?? [])
    .filter((entry) => ownershipClass(manifest, entry.from) === 'harness')
    .map((entry) => `${entry.to}/**`);
  return [...filePatterns, ...directoryPatterns];
}

/**
 * Appends the manifest's harness-ignore patterns (see `harnessIgnorePatterns`) to a copied
 * `.prettierignore`'s content, skipping any pattern already present verbatim. This is what
 * keeps seedling's own `.prettierignore` free to format its own harness files (nothing here
 * touches the source file, only the copy written to `outDir`) while every consumer receives
 * the harness paths pre-ignored — see .seed/issues/apply-ownership/spec.md, "Harness paths
 * are formatter-ignored by default".
 */
export function buildPrettierIgnoreContent(source, manifest) {
  const existingLines = new Set(source.split('\n'));
  const newPatterns = harnessIgnorePatterns(manifest).filter(
    (pattern) => !existingLines.has(pattern),
  );
  if (newPatterns.length === 0) return source;
  return (
    `${source.trimEnd()}\n\n` +
    '# Harness-class paths (scripts/lib/dist-manifest.mjs) -- appended at build time so a\n' +
    "# consumer's own Prettier config can never turn one into a phantom local edit\n" +
    `${newPatterns.join('\n')}\n`
  );
}

// The line `eslint.config.js` must carry verbatim so `applyEslintHarnessIgnores` has a fixed
// point to replace -- kept here rather than duplicated at both ends so the two can't drift out
// of sync with each other.
export const ESLINT_HARNESS_IGNORES_PLACEHOLDER = 'const HARNESS_IGNORES = [];';

/**
 * Replaces `eslint.config.js`'s `HARNESS_IGNORES` placeholder (declared once in the source
 * file, spread into its `ignores` array, and left empty there so seedling's own checkout still
 * lints its own harness files) with the manifest's actual harness-ignore patterns, for the copy
 * written to `outDir`. Mirrors `buildPrettierIgnoreContent`'s split between what this repo
 * applies to itself and what it ships.
 */
export function applyEslintHarnessIgnores(source, manifest) {
  if (!source.includes(ESLINT_HARNESS_IGNORES_PLACEHOLDER)) {
    throw new Error(
      `eslint.config.js no longer contains "${ESLINT_HARNESS_IGNORES_PLACEHOLDER}" -- buildDist ` +
        'has nowhere to substitute the shipped harness-ignore list (scripts/lib/dist-build.mjs)',
    );
  }
  const patterns = harnessIgnorePatterns(manifest);
  return source.replace(
    ESLINT_HARNESS_IGNORES_PLACEHOLDER,
    `const HARNESS_IGNORES = ${JSON.stringify(patterns)};`,
  );
}

/**
 * Every path this manifest ships: `copy` files, `stub` files, the `package.json` merge
 * singleton, and each `directories` entry's own `from` root — a directory ships as one
 * whole tree rather than file by file, so its ownership class is asserted once for the
 * root rather than per file inside it.
 */
export function shippedManifestPaths(manifest) {
  return [
    ...manifest.copy,
    ...Object.keys(manifest.stub ?? {}),
    ...(manifest.merge ? [manifest.merge] : []),
    ...(manifest.directories ?? []).map((entry) => entry.from),
  ];
}

/**
 * Looks up `filePath`'s ownership class (`harness` / `config` / `merge` / `package` — see
 * CONTEXT.md and dist-manifest.mjs's `classes`). A `directories` entry reads its class off
 * the entry itself; every other shipped path is looked up across `manifest.classes`'s four
 * buckets. Returns `'unclassified'` when no bucket claims the path and `'ambiguous'` when
 * more than one does, rather than picking one silently — manifest-coverage.test.mjs turns
 * both into a build-failing assertion that names the path.
 */
export function ownershipClass(manifest, filePath) {
  const directoryEntry = (manifest.directories ?? []).find((entry) => entry.from === filePath);
  if (directoryEntry) return directoryEntry.class ?? 'unclassified';

  const matches = Object.entries(manifest.classes ?? {}).filter(([, paths]) =>
    paths.includes(filePath),
  );
  if (matches.length === 0) return 'unclassified';
  if (matches.length > 1) return 'ambiguous';
  return matches[0][0];
}

/**
 * Every shipped path whose ownership class isn't exactly one of `harness`/`config`/`merge`/
 * `package`, as `"path: unclassified"` / `"path: ambiguous"` strings — a plain array so a
 * failing assertion prints the offending paths directly instead of a boolean.
 */
export function ownershipClassificationProblems(manifest) {
  return shippedManifestPaths(manifest)
    .map((filePath) => [filePath, ownershipClass(manifest, filePath)])
    .filter(([, result]) => result === 'unclassified' || result === 'ambiguous')
    .map(([filePath, result]) => `${filePath}: ${result}`);
}

/**
 * Pure planning step: given the manifest and the list of file paths present in the
 * source tree, decides what to copy verbatim, what to write as an empty stub, what to
 * merge (package.json), what whole directories to copy at a possibly-renamed path, and
 * what's excluded (everything else present in the source, not already covered by a
 * directories entry).
 */
export function planBuild(manifest, sourceEntries) {
  const ops = [];
  const shipped = new Set();
  const directories = manifest.directories ?? [];

  for (const filePath of manifest.copy) {
    ops.push({ type: 'copy', path: filePath });
    shipped.add(filePath);
  }

  for (const [filePath, content] of Object.entries(manifest.stub)) {
    ops.push({ type: 'stub', path: filePath, content });
    shipped.add(filePath);
  }

  if (manifest.merge) {
    ops.push({ type: 'merge', path: manifest.merge });
    shipped.add(manifest.merge);
  }

  for (const dir of directories) {
    ops.push({ type: 'copyDir', from: dir.from, to: dir.to });
  }

  const isUnderShippedDir = (filePath) =>
    directories.some((dir) => filePath === dir.from || filePath.startsWith(`${dir.from}/`));

  for (const filePath of sourceEntries) {
    if (shipped.has(filePath) || isUnderShippedDir(filePath)) continue;
    ops.push({ type: 'exclude', path: filePath });
  }

  return ops;
}

/**
 * Pure transform: reduces a parsed source package.json down to a fragment containing
 * only the keys the manifest says should merge into a consumer's package.json. Within
 * `scripts`, further narrows to `scriptsAllowlist` when given — seedling's own
 * maintainer-only scripts (e.g. `build`, `prepare`) invoke files that never ship in
 * `dist/`, so copying the whole `scripts` object verbatim would hand consumers scripts
 * they can't run.
 *
 * Each allowlist entry is either a plain script name (copied verbatim, source key === consumer
 * key) or `{ from, as }`, which reads `sourcePackageJson.scripts[from]` but writes it under the
 * `as` key instead — for a script whose consumer-facing command must differ from what the same
 * name runs inside seedling's own repo (see dist-manifest.mjs's `test:scripts` entry and
 * comment for why).
 */
export function buildPackageJsonFragment(sourcePackageJson, mergeKeys, scriptsAllowlist) {
  const fragment = {};
  for (const key of mergeKeys) {
    if (sourcePackageJson[key] === undefined) continue;
    if (key === 'scripts' && scriptsAllowlist) {
      const scripts = {};
      for (const entry of scriptsAllowlist) {
        const sourceName = typeof entry === 'string' ? entry : entry.from;
        const consumerName = typeof entry === 'string' ? entry : entry.as;
        if (sourcePackageJson.scripts[sourceName] !== undefined) {
          scripts[consumerName] = sourcePackageJson.scripts[sourceName];
        }
      }
      fragment.scripts = scripts;
    } else {
      fragment[key] = sourcePackageJson[key];
    }
  }
  return fragment;
}

/**
 * Writes `content` to `filePath`, creating any missing parent directories first.
 */
export function writeFile(filePath, content) {
  mkdirSync(path.dirname(filePath), { recursive: true });
  writeFileSync(filePath, content);
}

/**
 * Copies every file under `fromDir` to the same relative path under `toDir`, byte-for-byte,
 * creating directories as needed, and returns the relative paths copied. Shared by
 * buildDist's `copyDir` op and scripts/lib/skills-mirror.mjs, which both need to copy a
 * whole directory tree verbatim.
 */
export function copyTree(fromDir, toDir) {
  const relFiles = listFilesRecursive(fromDir);
  for (const relFile of relFiles) {
    const from = path.join(fromDir, relFile);
    const to = path.join(toDir, relFile);
    mkdirSync(path.dirname(to), { recursive: true });
    copyFileSync(from, to);
  }
  return relFiles;
}

// The two shipped files whose content must differ from what's in this repo's own tree (see
// dist-manifest.mjs's header comment and the two functions above): every other `copy` entry
// ships byte-for-byte, these two get their harness-ignore placeholder/block substituted into
// the copy written to `outDir` only.
const COPY_CONTENT_TRANSFORMS = {
  '.prettierignore': buildPrettierIgnoreContent,
  'eslint.config.js': applyEslintHarnessIgnores,
};

export function buildDist({ sourceDir, outDir, manifest = MANIFEST } = {}) {
  if (!sourceDir || !outDir) {
    throw new Error('buildDist requires both sourceDir and outDir');
  }

  rmSync(outDir, { recursive: true, force: true });
  mkdirSync(outDir, { recursive: true });

  const sourceEntries = listFilesRecursive(sourceDir);
  const plan = planBuild(manifest, sourceEntries);

  for (const op of plan) {
    if (op.type === 'copy') {
      const from = path.join(sourceDir, op.path);
      const to = path.join(outDir, op.path);
      const transform = COPY_CONTENT_TRANSFORMS[op.path];
      if (transform) {
        writeFile(to, transform(readFileSync(from, 'utf8'), manifest));
      } else {
        mkdirSync(path.dirname(to), { recursive: true });
        copyFileSync(from, to);
      }
    } else if (op.type === 'stub') {
      writeFile(path.join(outDir, op.path), op.content);
    } else if (op.type === 'merge') {
      const sourcePackageJson = JSON.parse(readFileSync(path.join(sourceDir, op.path), 'utf8'));
      const fragment = buildPackageJsonFragment(
        sourcePackageJson,
        manifest.mergeKeys,
        manifest.consumerScripts,
      );
      writeFile(path.join(outDir, op.path), JSON.stringify(fragment, null, 2) + '\n');
    } else if (op.type === 'copyDir') {
      copyTree(path.join(sourceDir, op.from), path.join(outDir, op.to));
    }
    // 'exclude' ops are informational only — nothing written to outDir.
  }

  return plan;
}
