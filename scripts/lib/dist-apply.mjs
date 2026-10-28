import { readFileSync, writeFileSync, mkdirSync, existsSync, mkdtempSync, rmSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import { listFilesRecursive, writeFile, buildDist, ownershipClass } from './dist-build.mjs';
import { MANIFEST } from './dist-manifest.mjs';
import { unifiedDiff } from './unified-diff.mjs';

export const VERSION_MARKER_FILE = '.seedling/version';
// Pre-migration location (root dotfile), still read as a fallback so an existing consumer's
// already-committed marker survives the upgrade — see readVersionMarker/writeVersionMarker.
export const LEGACY_VERSION_MARKER_FILE = '.seedling-version';
export const BASE_STORE_DIR = '.seedling/base';
export const CONFLICT_DIR = '.seedling/conflicts';

// The legacy consumer case (ticket 10): a `CLAUDE.md` written by a seedling release before the
// instructions moved to `.claude/rules/seedling.md` still carries these section headings
// verbatim. Apply never rewrites a config-class file, so the only thing it can do is name the
// duplication and point at `seedling migrate claude-md` (ticket 11) -- detection has to work off
// headings alone since apply has no record of what an older release shipped as CLAUDE.md.
const LEGACY_CLAUDE_MD_HEADINGS = [
  '## Agent skills',
  '### Findings during implementation',
  '## Code quality gates',
];

// Retirement (removed/orphaned, ticket consumer-ownership/01) needs a retired path's
// ownership class, but `ownershipClassOf` reads the *current* manifest, which by definition
// no longer names a path that just left it — every retired path reads back 'unclassified'
// there, whatever it used to be. The marker's `files` map only ever recorded a content hash
// per path, so that alone can't answer the question either. Rather than a new module or a
// migration command, the marker gains a second map next to `files` — `classes[path]`, the
// ownership class `record()` looked up at the moment it last wrote that path — written by the
// same call that writes `files[path]`, read back only by the retirement check below. A path
// recorded before this map existed simply has no entry, so retirement falls back to the
// incoming manifest's own `retired[path]` map (see dist-manifest.mjs's `RETIRED`) — the
// dist that just stopped shipping a path is the one place that still knows what class it
// carried. Only when *neither* source names a class does retirement treat the path as
// "unknown" and leave it alone, the same as it always has. `config`/`merge` paths never need
// an entry for retirement's sake — retirement only ever acts on a `harness` class — so this
// costs one map key per `harness`-class write, not one per shipped path.

// The next action an `orphaned` report line carries. A doc's edit belongs in the mirrored
// Project doc; a doc that already sits at that path (the old `docs/agents/<name>.md` location)
// *is* the Project doc now, so the move is to trim it to the consumer's own additions rather
// than to copy it somewhere. A script's edit belongs in a config-class seam. The Harness
// doc/Project doc pairing this hard-codes is `.claude/rules/seedling.md`'s to define — this
// message only ever needs the one path a consumer's next action names (see user story 7),
// not a second router for the rule itself.
function orphanedNextAction(filePath) {
  if (!filePath.endsWith('.md')) return 'move your edit to a config-class seam instead';
  const name = path.posix.basename(filePath);
  const projectDoc = `docs/agents/${name}`;
  if (filePath === projectDoc) {
    return `this path is now your Project doc: keep only your own additions here; seedling's text lives at .seed/agents/docs/${name}`;
  }
  return `move your edit to the mirrored Project doc: ${projectDoc}`;
}

function claudeMdCarriesLegacySeedlingHeadings(content) {
  const text = content.toString('utf8');
  return LEGACY_CLAUDE_MD_HEADINGS.every((heading) => text.includes(heading));
}

/**
 * Pure planning step: given the list of files `dist/` ships, the paths already present
 * in the target repo, and a `classify(path)` callback that reports one of seven statuses
 * for an existing target file, decides what to create, what's safe to update, what to
 * repair (resync the marker without changing content), what to overwrite, what to merge,
 * what's a conflict, what's a collision, and what to leave as the consumer's own.
 * `package.json` never goes through this generic file plan — it's always merged by a
 * dedicated step instead.
 *
 * `classify`'s statuses: `matchesLastApplied` (unedited since apply last wrote it),
 * `matchesIncoming` (already equals the incoming content despite a stale marker entry),
 * `mergesCleanly` (a merge-class edit that merges cleanly against a stored base),
 * `conflict` (a merge-class edit that couldn't be resolved automatically — see
 * CONTEXT.md's Conflict entry), `overwrote` (a harness-class file edited since apply
 * last wrote it), `collision` (a harness-class path present in the target with no
 * marker entry — see CONTEXT.md's Collision entry), and `kept` (a config-class path
 * present in the target, left exactly as the consumer has it regardless of content —
 * `applyDist` tracks a separate `defaultChanged` list alongside this plan for the subset
 * whose shipped default has since moved).
 */
export function planApply(distFiles, targetState, classify) {
  const plan = {
    toCreate: [],
    toUpdate: [],
    toRepair: [],
    toOverwrite: [],
    toMerge: [],
    conflict: [],
    collision: [],
    kept: [],
    mergePackageJson: false,
  };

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
    else if (status === 'mergesCleanly') plan.toMerge.push(filePath);
    else if (status === 'conflict') plan.conflict.push(filePath);
    else if (status === 'overwrote') plan.toOverwrite.push(filePath);
    else if (status === 'collision') plan.collision.push(filePath);
    else if (status === 'kept') plan.kept.push(filePath);
  }

  return plan;
}

function sha256(content) {
  return createHash('sha256').update(content).digest('hex');
}

function isBinary(content) {
  return content.includes(0x00);
}

/**
 * Returns `content` with CRLF folded to LF at the byte level, no decoding; binary content
 * comes back untouched. Windows tooling routinely leaves CRLF working trees that git's own
 * `text=auto` calls clean, so a line-ending-only difference is not a local edit.
 */
export function normalizeEol(content) {
  if (isBinary(content) || !content.includes(0x0d)) return content;
  const out = Buffer.allocUnsafe(content.length);
  let length = 0;
  for (let i = 0; i < content.length; i++) {
    if (content[i] === 0x0d && content[i + 1] === 0x0a) continue;
    out[length++] = content[i];
  }
  return out.subarray(0, length);
}

/**
 * The one hash used for classification and marker recording: sha256 of the EOL-normalized
 * bytes. Shipped content is LF, so this equals the raw sha256 for everything seedling
 * writes, and markers recorded before normalization existed stay valid without migration.
 */
export function contentHash(content) {
  return sha256(normalizeEol(content));
}

/**
 * Three-way merges `local`'s edits against `incoming`'s changes, both diffed from
 * `base`, via `git merge-file` — the one PATH dependency the apply path takes on,
 * accepted by ADR 0002 as its documented exception on condition it never fails
 * silently. `spawnMergeFile` defaults to the real `git` spawn; tests override it to
 * simulate git being absent from PATH without touching the environment.
 *
 * Returns `{ status: 'merged', content }` on a clean merge, `{ status: 'conflict', content }`
 * when local and incoming changed the same lines — `content` is `git merge-file`'s own
 * marker-bearing output, for the caller to write to the conflict side directory rather than
 * the consumer's real file — or `{ status: 'unavailable' }` when `git` itself could not be
 * spawned. `label` names the conflict markers (`<<<<<<< <label> (yours)`, etc.) — without it,
 * git falls back to the scratch temp file's own path, which means nothing once that directory
 * is deleted (see the `finally` block below).
 */
export function threeWayMerge({
  base,
  local,
  incoming,
  spawnMergeFile = spawnSync,
  label = 'local',
}) {
  const tempDir = mkdtempSync(path.join(os.tmpdir(), 'seedling-merge-'));
  try {
    const basePath = path.join(tempDir, 'base');
    const localPath = path.join(tempDir, 'local');
    const incomingPath = path.join(tempDir, 'incoming');
    writeFileSync(basePath, base);
    writeFileSync(localPath, local);
    writeFileSync(incomingPath, incoming);

    // -p prints the merge result to stdout instead of overwriting `localPath` in place, so
    // neither a clean merge nor a conflict ever leaves anything on disk — not even in this
    // scratch dir, let alone the consumer's real file. On a conflict, git still exits non-zero
    // (the conflict count) but stdout carries the same content `-p` promises: local and
    // incoming blended together with `<<<<<<<`/`=======`/`>>>>>>>` markers around the
    // overlapping lines — exactly what the caller writes to the conflict side directory. The
    // three `-L` labels replace git's default marker text (the scratch file paths above,
    // meaningless once this temp dir is gone) with something the consumer can read.
    const result = spawnMergeFile(
      'git',
      [
        'merge-file',
        '-p',
        '-L',
        `${label} (yours)`,
        '-L',
        `${label} (base)`,
        '-L',
        `${label} (incoming)`,
        localPath,
        basePath,
        incomingPath,
      ],
      { maxBuffer: 64 * 1024 * 1024 },
    );

    if (result.error) return { status: 'unavailable' };
    if (result.status === 0) return { status: 'merged', content: result.stdout };
    return { status: 'conflict', content: result.stdout };
  } finally {
    rmSync(tempDir, { recursive: true, force: true });
  }
}

// The four reasons a merge-class edit ends up a conflict, each with its own side-directory
// content — see CONTEXT.md's Conflict entry. `markers` needs no header: git's own
// `<<<<<<<`/`=======`/`>>>>>>>` output already says what it is.
function twoWayConflictContent(filePath, local, incoming) {
  const diff = unifiedDiff(local.toString('utf8'), incoming.toString('utf8'), {
    oldLabel: `${filePath} (yours)`,
    newLabel: `${filePath} (incoming)`,
  });
  return (
    'Only a two-way diff was possible — no base was recorded for this file (it predates\n' +
    "seedling's base store, or the store was pruned). Resolve by hand, or take the incoming\n" +
    `version with: seedling apply --force ${filePath}\n\n${diff}`
  );
}

function binaryConflictContent(filePath) {
  return (
    `Binary content couldn't be merged for ${filePath} — local and incoming differ and no\n` +
    'merge was attempted. Resolve by hand, or take the incoming version with:\n' +
    `seedling apply --force ${filePath}\n`
  );
}

function mergeEngineUnavailableConflictContent(filePath) {
  return (
    `git merge-file could not be run (git not found on PATH) — ${filePath}'s local and\n` +
    'incoming versions could not be merged automatically. Install git and re-run apply, or\n' +
    `resolve by hand, or take the incoming version with: seedling apply --force ${filePath}\n`
  );
}

function baseBlobPath(targetDir, hash) {
  return path.join(targetDir, BASE_STORE_DIR, hash);
}

/**
 * Reads the base blob recorded under `hash` in `targetDir`'s base store, or `null` when
 * none was recorded. Exported, with the marker read/write below, for backfill-base.mjs,
 * which populates the store without a full applyDist run.
 */
export function readBaseBlob(targetDir, hash) {
  const blobPath = baseBlobPath(targetDir, hash);
  return existsSync(blobPath) ? readFileSync(blobPath) : null;
}

/** Stores `content` as the base blob for `hash`, creating the store directory as needed. */
export function writeBaseBlob(targetDir, hash, content) {
  writeFile(baseBlobPath(targetDir, hash), content);
}

// Drops `//` and `/* */` comments before the import scan below, walking the source
// char-by-char so a comment delimiter or a quoted path that only *looks* like an import
// inside a string literal (e.g. a URL, or prose quoting a filename) is never mistaken for
// one sitting in real comment text. String literals are copied through verbatim, quotes
// and all, since a genuine import specifier is itself one.
function stripComments(source) {
  let out = '';
  for (let i = 0; i < source.length;) {
    const ch = source[i];
    if (ch === '"' || ch === "'" || ch === '`') {
      let j = i + 1;
      while (j < source.length && source[j] !== ch) j += source[j] === '\\' ? 2 : 1;
      out += source.slice(i, Math.min(j + 1, source.length));
      i = j + 1;
      continue;
    }
    if (ch === '/' && source[i + 1] === '/') {
      const end = source.indexOf('\n', i);
      i = end === -1 ? source.length : end;
      continue;
    }
    if (ch === '/' && source[i + 1] === '*') {
      const end = source.indexOf('*/', i + 2);
      i = end === -1 ? source.length : end + 2;
      continue;
    }
    out += ch;
    i++;
  }
  return out;
}

// Anchored on the import/export keyword starting the statement (no `;` before `from`) rather
// than matching `from '...'` anywhere in the text -- otherwise a comment like `// differs from
// './old-behavior.mjs'` reads as a broken import.
const FROM_RE = /\b(?:import|export)\b[^;]*?\bfrom\s+['"](\.\.?\/[^'"]+)['"]/g;
const BARE_IMPORT_RE = /(?:^|[;\s])import\s+['"](\.\.?\/[^'"]+)['"]/g;

export function relativeImportSpecifiers(source) {
  const code = stripComments(source);
  const specifiers = [];
  for (const re of [FROM_RE, BARE_IMPORT_RE]) {
    for (const match of code.matchAll(re)) specifiers.push(match[1]);
  }
  return specifiers;
}

/**
 * Pure guard: among the .mjs files apply wrote, finds relative static imports that
 * resolve to a file apply knowingly left stale (an unresolved conflict, or left alone
 * as a collision). A written file depending on a stale one is how two releases in a
 * row broke a consumer at import time with apply reporting success — leaving the file
 * stale is legitimate, but it must not stay silent when something apply just wrote
 * depends on it. Imports that resolve anywhere outside the stale list (consumer-owned
 * paths included) are none of apply's business.
 */
export function unsatisfiedImports({ writtenFiles, staleFiles, readWrittenContent }) {
  const stale = new Set(staleFiles);
  if (stale.size === 0) return [];
  const violations = [];
  for (const importer of writtenFiles) {
    if (!importer.endsWith('.mjs')) continue;
    for (const specifier of relativeImportSpecifiers(readWrittenContent(importer))) {
      const dependency = path.posix.join(path.posix.dirname(importer), specifier);
      if (stale.has(dependency)) violations.push({ importer, dependency });
    }
  }
  return violations;
}

/**
 * Reads `targetDir`'s version marker as `{ ref, appliedAt, files, classes }`, where `files`
 * maps each recorded path to its content hash and `classes` maps a subset of those same paths
 * (see the retirement comment near the top of this module) to the ownership class `record()`
 * last wrote them under; a target without a marker reads as empty, and a marker written before
 * `classes` existed reads it back as `{}`. Falls back to the legacy root `.seedling-version`
 * when `.seedling/version` doesn't exist yet, so an existing consumer's already-committed
 * marker is read as-is on the first apply after upgrading rather than misread as a fresh
 * install — `writeVersionMarker` migrates it to the new location on that same run.
 */
function readMarkerFile(markerPath) {
  const marker = JSON.parse(readFileSync(markerPath, 'utf8'));
  return { classes: {}, ...marker };
}

export function readVersionMarker(targetDir) {
  const markerPath = path.join(targetDir, VERSION_MARKER_FILE);
  if (existsSync(markerPath)) {
    return readMarkerFile(markerPath);
  }
  const legacyPath = path.join(targetDir, LEGACY_VERSION_MARKER_FILE);
  if (existsSync(legacyPath)) {
    return readMarkerFile(legacyPath);
  }
  return { ref: null, appliedAt: null, files: {}, classes: {} };
}

// Windows refuses a truncating open while another process holds a memory mapping on the
// file (ERROR_USER_MAPPED_FILE, which libuv has no name for, so Node reports `UNKNOWN`) or a
// share lock (`EBUSY`), and real-time scanners hold one on a freshly written file for a few
// milliseconds. The marker is rewritten once per applied file, so a run of any size races
// them; a bounded retry rides the window out, and anything that outlasts it still throws.
// Writing to a temp file and renaming over the marker is not an alternative: the rename
// fails with `EPERM` against the very same holders.
const TRANSIENT_WRITE_CODES = new Set(['UNKNOWN', 'EBUSY', 'EPERM']);
const MARKER_WRITE_ATTEMPTS = 50;
const MARKER_WRITE_RETRY_MS = 40;

/**
 * Writes `marker` as `targetDir`'s version marker, pretty-printed with a trailing newline, to
 * `.seedling/version`, creating that directory if needed. Once the new file is written,
 * removes the legacy root `.seedling-version` if it's still there: the new file lands before
 * the old one is removed, so a crash between the two writes never leaves a run with neither
 * file readable.
 */
export function writeVersionMarker(targetDir, marker) {
  const markerPath = path.join(targetDir, VERSION_MARKER_FILE);
  // The "nothing to write" trailing write in applyDist can reach here with no prior
  // writeBaseBlob call having created .seedling/ yet in the same run.
  mkdirSync(path.dirname(markerPath), { recursive: true });
  const content = JSON.stringify(marker, null, 2) + '\n';
  for (let attempt = 1; ; attempt++) {
    try {
      writeFileSync(markerPath, content);
      break;
    } catch (error) {
      if (attempt === MARKER_WRITE_ATTEMPTS || !TRANSIENT_WRITE_CODES.has(error.code)) throw error;
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, MARKER_WRITE_RETRY_MS);
    }
  }
  rmSync(path.join(targetDir, LEGACY_VERSION_MARKER_FILE), { force: true });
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

/**
 * The resolution-pass contract: called once per unresolved entry — every `conflict`,
 * `collision`, and `kept` path the plan produced, in that order — with `{ path, class,
 * outcome, localContent, incomingContent, baseContent? }` (`class` is the ownership class,
 * `outcome` one of `'conflict'`/`'collision'`/`'kept'`, contents are raw `Buffer`s read from
 * disk, `baseContent` present only when a base blob was found). Returns `'overwrite'` or
 * `'keep'`, synchronously or via a Promise — `applyDist` always `await`s it, so a plain
 * scripted resolver in a test and the CLI's `readline`-driven prompt both fit the same
 * shape. `applyDist` calls `resolve` at all only when a caller supplies one: omit it and
 * `applyDist` returns the plan synchronously. A path resolved to
 * `'overwrite'` is written and recorded exactly like an `updated` file — marker hash and
 * base blob against the incoming content — and moves from its original plan field into
 * `plan.resolved`; `'keep'` leaves the path (and its plan field) untouched. `'resolved'`,
 * accepted for a `conflict` entry only, means the consumer merged it by hand: the file is left
 * alone, the incoming content is recorded as its marker hash and base blob, and the path moves
 * from `plan.conflict` to `plan.markedResolved`.
 * @typedef {{
 *   path: string,
 *   class: string,
 *   outcome: 'conflict' | 'collision' | 'kept',
 *   localContent: Buffer,
 *   incomingContent: Buffer,
 *   baseContent?: Buffer,
 * }} UnresolvedEntry
 * @typedef {'overwrite' | 'keep' | 'resolved'} Resolution
 * @typedef {(entry: UnresolvedEntry) => Resolution | Promise<Resolution>} Resolver
 */

/**
 * Applies a built `distDir` onto `targetDir`: classifies every shipped path by ownership
 * class against the version marker and base store, writes what may be written (unless
 * `dryRun`), records marker hashes, ownership classes, and base blobs, and returns the plan —
 * one path list per report outcome (`toCreate`, `toUpdate`, `toRepair`, `toOverwrite`,
 * `toMerge`, `conflict`, `collision`, `kept`, `resolved`, `markedResolved`, `defaultChanged`, `removed`,
 * `orphaned`) plus `orphanedMessage`, `hints`, `brokenImports`, `mergePackageJson`, and
 * `mergeEngineUnavailable`. Synchronous without `resolve`; with one, returns a Promise of the
 * plan after the resolution pass.
 *
 * `removed`/`orphaned` cover a path recorded in the marker as `harness`-class (see the
 * retirement comment near the top of this module) that the incoming manifest no longer ships
 * at all — never a path this run is merely updating. `forcePaths` names the `orphaned` paths
 * (from a prior, resolver-free plan) to delete anyway, the retirement equivalent of `resolve`
 * sending a conflict/collision/kept path to incoming; empty by default, so an ordinary apply
 * never force-deletes anything.
 */
export function applyDist({
  distDir,
  targetDir,
  ref = null,
  dryRun = false,
  spawnMergeFile,
  // Defaults to the real manifest so a caller that ships from the actual dist build
  // gets the real ownership policy for free; tests inject their own to say which class
  // a hand-made fixture path has, the same way spawnMergeFile is injected.
  ownershipClassOf = (filePath) => ownershipClass(MANIFEST, filePath),
  // The class a retired path (one the incoming manifest no longer ships at all) carried
  // while it did — see dist-manifest.mjs's `RETIRED` and the retirement comment above.
  // Defaults to the real manifest's map so a caller shipping from the actual dist build gets
  // the real retirement policy for free; tests inject their own the same way ownershipClassOf
  // is injected.
  retired = MANIFEST.retired ?? {},
  // See the Resolver typedef above. Undefined for an ordinary apply — the resolution pass
  // below is skipped entirely and applyDist returns synchronously.
  resolve,
  forcePaths = [],
} = {}) {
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

  // Populated by classify() when a locally-edited file merges cleanly, so the write loop
  // below never has to re-run git merge-file: `mergeResults` holds the blended content to
  // write, keyed by the same filePath the plan lists it under.
  const mergeResults = new Map();
  let mergeEngineUnavailable = false;

  // Populated by classify() for every `conflict` outcome: `conflictContents` holds the
  // side-directory file's content (conflict markers, a two-way diff, or an explanatory
  // message — see CONTEXT.md's Conflict entry), and `conflictReasons` names which of the
  // four kinds produced it (`markers` / `two-way` / `binary` / `unavailable`) so the CLI
  // report can say why, not just that.
  const conflictContents = new Map();
  const conflictReasons = new Map();

  // Populated by classify() for a `kept` config path whose marker hash (the hash recorded
  // when the consumer's copy was created) no longer matches the shipped content — read
  // alongside `plan.kept` rather than replacing it, since the two are independent facts
  // about the same path.
  const defaultChangedFiles = [];

  // Populated by classify() when a `kept` config-class `CLAUDE.md` still carries seedling's
  // pre-migration section headings verbatim -- the legacy consumer that `seedling migrate
  // claude-md` exists for. A flat list of fixed-vocabulary lines, not a per-file map: only
  // `CLAUDE.md` can trigger one today, and a fixed line (see bin/seedling.mjs's
  // REPORT_SECTIONS) is easier for a Skill to act on than a growing structure would be.
  const hints = [];

  // Populated by classify() for every `conflict`/`collision`/`kept` outcome — the three
  // outcomes a `resolve` callback (see below) gets to decide on. Keyed by filePath, so the
  // resolution pass can hand each one back to the caller without re-reading the files.
  const localContentByPath = new Map();
  const incomingContentByPath = new Map();
  const baseContentByPath = new Map();
  const captureUnresolvedContent = (filePath, local, incoming, base) => {
    localContentByPath.set(filePath, local);
    incomingContentByPath.set(filePath, incoming);
    if (base) baseContentByPath.set(filePath, base);
  };

  const classify = (filePath) => {
    const localRaw = readFileSync(path.join(targetDir, filePath));
    const current = contentHash(localRaw);
    const ownership = ownershipClassOf(filePath);

    // Harness-class files never merge — seedling owns them outright, so a local edit
    // is always drift rather than a legitimate customization. What happened to the
    // marker entry, not the three-way-merge machinery below, decides the outcome.
    if (ownership === 'harness') {
      const incomingHarnessRaw = readFileSync(path.join(distDir, filePath));
      if (current === contentHash(incomingHarnessRaw)) return 'matchesIncoming';
      if (marker.files[filePath] === undefined) {
        captureUnresolvedContent(filePath, localRaw, incomingHarnessRaw);
        return 'collision';
      }
      return marker.files[filePath] === current ? 'matchesLastApplied' : 'overwrote';
    }

    // Config-class files are the consumer's outright — apply never rewrites one that's
    // already there, regardless of what it contains. A recorded marker hash with no
    // match against the current shipped content means the default the consumer built on
    // has since moved; that's worth a separate note (`defaultChangedFiles`), not a
    // different outcome — a marker-less legacy file has nothing recorded to compare
    // against, so it's silently `kept` too.
    if (ownership === 'config') {
      const recordedHash = marker.files[filePath];
      const incomingConfigRaw = readFileSync(path.join(distDir, filePath));
      if (recordedHash !== undefined && contentHash(incomingConfigRaw) !== recordedHash) {
        defaultChangedFiles.push(filePath);
      }
      if (filePath === 'CLAUDE.md' && claudeMdCarriesLegacySeedlingHeadings(localRaw)) {
        hints.push(
          "CLAUDE.md still contains seedling's section headings from an earlier release, now " +
            'duplicated by .claude/rules/seedling.md — run "seedling migrate claude-md" to remove them.',
        );
      }
      captureUnresolvedContent(
        filePath,
        localRaw,
        incomingConfigRaw,
        recordedHash !== undefined ? readBaseBlob(targetDir, recordedHash) : null,
      );
      return 'kept';
    }

    if (marker.files[filePath] === current) return 'matchesLastApplied';
    const incomingRaw = readFileSync(path.join(distDir, filePath));
    const incoming = contentHash(incomingRaw);
    if (current === incoming) return 'matchesIncoming';

    // A genuine local edit. Only mergeable if this file's marker hash has a stored base
    // (it was applied at least once since this feature shipped) and none of the three
    // inputs are binary — diff3's line-based merge on arbitrary binary bytes could
    // "cleanly" recombine byte ranges into something that merely looks clean, which is
    // worse than a conflict for exactly the files this guarantee protects. Either way the
    // edit is never silently dropped: it lands as `conflict`, with a side file explaining
    // which of the two reasons applied.
    const baseHash = marker.files[filePath];
    const baseRaw = baseHash ? readBaseBlob(targetDir, baseHash) : null;
    if (!baseRaw) {
      conflictReasons.set(filePath, 'two-way');
      conflictContents.set(filePath, twoWayConflictContent(filePath, localRaw, incomingRaw));
      captureUnresolvedContent(filePath, localRaw, incomingRaw);
      return 'conflict';
    }
    if (isBinary(baseRaw) || isBinary(localRaw) || isBinary(incomingRaw)) {
      conflictReasons.set(filePath, 'binary');
      conflictContents.set(filePath, binaryConflictContent(filePath));
      captureUnresolvedContent(filePath, localRaw, incomingRaw, baseRaw);
      return 'conflict';
    }

    const result = threeWayMerge({
      base: normalizeEol(baseRaw),
      local: normalizeEol(localRaw),
      incoming: normalizeEol(incomingRaw),
      label: filePath,
      ...(spawnMergeFile ? { spawnMergeFile } : {}),
    });

    if (result.status === 'merged') {
      mergeResults.set(filePath, result.content);
      return 'mergesCleanly';
    }
    if (result.status === 'unavailable') {
      mergeEngineUnavailable = true;
      conflictReasons.set(filePath, 'unavailable');
      conflictContents.set(filePath, mergeEngineUnavailableConflictContent(filePath));
      captureUnresolvedContent(filePath, localRaw, incomingRaw, baseRaw);
      return 'conflict';
    }
    conflictReasons.set(filePath, 'markers');
    conflictContents.set(filePath, result.content);
    captureUnresolvedContent(filePath, localRaw, incomingRaw, baseRaw);
    return 'conflict';
  };

  const plan = planApply(distFiles, targetState, classify);
  plan.mergeEngineUnavailable = mergeEngineUnavailable;
  plan.defaultChanged = defaultChangedFiles;
  plan.hints = hints;

  // Retirement: every path the marker still remembers that the incoming manifest no longer
  // ships at all — distinct from everything planApply just classified, which only ever looks
  // at paths dist still ships. Only a path recorded `harness` is retirement's business; a
  // `config`/`merge` path (or one with no recorded class — see the module header comment)
  // leaving the manifest is left exactly as the marker has it, forever, same as before this
  // outcome pair existed.
  plan.removed = [];
  plan.orphaned = [];
  plan.orphanedMessage = {};
  // Paths whose marker entry is dropped without any write to the target tree: harness paths
  // missing from the tree already (silent, per CONTEXT.md's Removed/Orphaned entries) plus
  // every `removed` path once it's actually deleted below. Computed here, alongside the report
  // lists, so `finish()` never has to re-derive which retired paths need which marker action.
  const retiredToDrop = [];
  const retiredToDelete = [];
  for (const filePath of Object.keys(marker.files)) {
    if (filePath === 'package.json' || distFiles.includes(filePath)) continue;
    // The marker's own recorded class wins when present (it reflects what this exact
    // consumer tree was last written under); a marker written before `classes` existed
    // falls back to what the incoming manifest says this path used to be.
    const retiredClass = marker.classes[filePath] ?? retired[filePath];
    if (retiredClass !== 'harness') continue;

    const retiredPath = path.join(targetDir, filePath);
    if (!existsSync(retiredPath)) {
      retiredToDrop.push(filePath);
      continue;
    }

    const current = contentHash(readFileSync(retiredPath));
    if (marker.files[filePath] === current || forcePaths.includes(filePath)) {
      plan.removed.push(filePath);
      retiredToDelete.push(filePath);
    } else {
      plan.orphaned.push(filePath);
      plan.orphanedMessage[filePath] = orphanedNextAction(filePath);
    }
  }
  // One reason per `plan.conflict` entry (`markers` / `two-way` / `binary` / `unavailable`),
  // for a report line that says why, not just that — see CONTEXT.md's Conflict entry.
  plan.conflictReason = Object.fromEntries(conflictReasons);
  // Paths a `resolve` callback sent to incoming — always present, empty when no resolver
  // ran, so a caller never has to branch on whether one was supplied.
  plan.resolved = [];
  plan.markedResolved = [];

  // Everything from here down reads `plan.conflict`/`plan.collision`/`plan.kept` — final
  // once the resolution pass below (if any) has moved resolved paths out of them — so the
  // broken-import guard and the writes it guards both see the same, settled plan.
  const finish = () => {
    // The broken-import guard only cares about files whose content actually changed this
    // run, not everything `toUpdate` is willing to overwrite: `toUpdate` also holds files
    // that are safe to touch but happen to be byte-identical to what dist already shipped
    // last time (a release where that particular file didn't change), and `toRepair` is
    // unchanged by definition (`matchesIncoming`). A file sitting untouched next to a
    // locally-edited dependency was already sitting there before this apply ran —
    // re-stating the same content isn't new information, so it's not this apply's problem
    // to flag.
    const changedThisRun = (filePath) =>
      contentHash(readFileSync(path.join(distDir, filePath))) !==
      contentHash(readFileSync(path.join(targetDir, filePath)));

    // A cleanly merged file always counts as written even though its content came from
    // threeWayMerge rather than dist verbatim — it changed relative to what was on disk,
    // the same test that puts toUpdate in the written set. Scan the merged blend itself,
    // not dist's raw content, since that blend (consumer edits included) is what will
    // actually execute.
    const writtenContent = (filePath) =>
      mergeResults.has(filePath)
        ? mergeResults.get(filePath).toString('utf8')
        : readFileSync(path.join(distDir, filePath), 'utf8');

    plan.brokenImports = unsatisfiedImports({
      writtenFiles: [
        ...plan.toCreate,
        ...plan.toUpdate.filter(changedThisRun),
        ...plan.toMerge,
        ...plan.toOverwrite,
        // A path a resolver sent to incoming is written this run exactly like toOverwrite —
        // it's no longer stale, so it belongs on the written side of the guard, not the
        // stale side below.
        ...plan.resolved,
      ],
      // A collision is left stale exactly like a conflict: apply never wrote it, so a
      // written file that imports it may not get what it expects. An orphaned retired path
      // is stale the same way — it's left byte-identical, never written this run. A `kept`
      // config file is deliberately not in this list — it's the consumer's outright, never a
      // byproduct of apply declining to resolve an edit, so a harness file depending on it
      // (the shipped `run-quality-gate.mjs` importing the consumer's own
      // `quality-gate-steps.mjs`) is depending on exactly what it's supposed to.
      staleFiles: [...plan.conflict, ...plan.collision, ...plan.orphaned],
      readWrittenContent: writtenContent,
    });

    if (dryRun) {
      return plan;
    }

    // The conflict side directory is rebuilt from scratch on every real apply, never merely
    // appended to: a path that conflicted last release but resolved (or stopped shipping)
    // this one would otherwise leave its old side file behind, where it could be mistaken
    // for a current conflict — a resolver sending a conflict to incoming resolves it the
    // same way, so `plan.conflict` no longer names it and no side file gets written for it
    // here. Left alone under `dryRun` — a dry run's whole contract is computing the plan
    // without writing anything, and deleting a stale side file is still a write.
    const conflictDir = path.join(targetDir, CONFLICT_DIR);
    rmSync(conflictDir, { recursive: true, force: true });
    for (const filePath of plan.conflict) {
      writeFile(path.join(conflictDir, filePath), conflictContents.get(filePath));
    }

    // The marker is rewritten after every file write, not once at the end: an apply
    // interrupted mid-run (a throw in the package.json merge, a locked file, Ctrl+C)
    // must not leave already-written files recorded under their previous hashes, or every
    // later run misreads them as a conflict and leaves them stuck that way forever.
    // `record` also stages `content` as this hash's base blob, so a future divergence of
    // this same file always has something to diff against.
    const files = { ...marker.files };
    const classes = { ...marker.classes };
    let wrote = false;
    // Every marker write shares this shape — `files`/`classes` are mutated in place by the
    // callers below, so reading them at call time (rather than passing them in) always
    // reflects the latest write, no matter which of the three call sites (here, in
    // `dropRetiredEntry`, or the trailing nothing-applied write) fires last.
    const persistMarker = () =>
      writeVersionMarker(targetDir, { ref, appliedAt: new Date().toISOString(), files, classes });
    const record = (filePath, content) => {
      const checksum = contentHash(content);
      files[filePath] = checksum;
      classes[filePath] = ownershipClassOf(filePath);
      writeBaseBlob(targetDir, checksum, content);
      wrote = true;
      persistMarker();
    };

    // Retirement's marker-only half: a path already missing from the tree, and a `removed`
    // path once its bytes are gone, both drop out of the marker the same way — no base blob
    // to prune, since a `harness` path's base blob (if any) is keyed by content hash and may
    // still be shared by another recorded path.
    const dropRetiredEntry = (filePath) => {
      delete files[filePath];
      delete classes[filePath];
      wrote = true;
      persistMarker();
    };
    for (const filePath of retiredToDrop) dropRetiredEntry(filePath);
    for (const filePath of retiredToDelete) {
      rmSync(path.join(targetDir, filePath), { force: true });
      dropRetiredEntry(filePath);
    }

    // toOverwrite writes and records exactly like toUpdate — a harness-class file is
    // written unconditionally either way; only the report line and the reason differ.
    for (const filePath of [
      ...plan.toCreate,
      ...plan.toUpdate,
      ...plan.toRepair,
      ...plan.toOverwrite,
    ]) {
      const content = readFileSync(path.join(distDir, filePath));
      writeFile(path.join(targetDir, filePath), content);
      record(filePath, content);
    }

    // A merged file is written as the blend (base+local+incoming), but recorded — marker
    // hash and base blob alike — against the plain incoming content, not the blend. If the
    // blend were recorded, the very next apply would see current === marker and route this
    // file through toUpdate's unconditional overwrite, silently discarding the consumer's
    // edit. Recording the incoming side instead guarantees current can never again equal
    // the marker while the edit survives, so every future apply keeps returning here for
    // another three-way merge — and the stored base for that merge is exactly the upstream
    // content this merge just diffed against, which is what the next merge needs as its
    // base.
    for (const filePath of plan.toMerge) {
      const incomingContent = readFileSync(path.join(distDir, filePath));
      writeFile(path.join(targetDir, filePath), mergeResults.get(filePath));
      record(filePath, incomingContent);
    }

    // A resolved path (any of conflict/collision/kept, sent to incoming by `resolve`) is
    // written and recorded exactly like toMerge's incoming side — plain incoming content on
    // disk, marker hash and base blob against that same content, so the very next apply
    // (resolver-free) sees current === marker and reports it `updated`, back under
    // automatic updates.
    for (const filePath of plan.resolved) {
      const content = readFileSync(path.join(distDir, filePath));
      writeFile(path.join(targetDir, filePath), content);
      record(filePath, content);
    }

    // A conflict the consumer merged by hand keeps their file and records the incoming side as
    // its base, so the next release merges only what changed upstream since this one.
    for (const filePath of plan.markedResolved) {
      record(filePath, readFileSync(path.join(distDir, filePath)));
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
      record('package.json', Buffer.from(mergedContent));
    }

    // Every record() call above already wrote this exact `files` map (only `appliedAt`
    // would differ), so a run that touched at least one file needs no trailing rewrite. The
    // nothing-applied case still needs this write — it's the only one, and it's what lets
    // `ref`/`appliedAt` refresh even when every file was already current.
    if (!wrote) {
      persistMarker();
    }

    return plan;
  };

  if (!resolve) {
    return finish();
  }

  // The resolution pass: one `resolve` call per unresolved entry, awaited so a synchronous
  // scripted resolver and the CLI's async prompt both work unchanged (see the Resolver
  // typedef above). Only entries resolved to `'overwrite'` move — into `plan.resolved`, out
  // of whichever of conflict/collision/kept/defaultChanged named them — so `finish()` above
  // sees a plan with every resolved path already settled, no different from one that never
  // needed resolving.
  return (async () => {
    const unresolved = [
      ...plan.conflict.map((filePath) => ({ filePath, outcome: 'conflict' })),
      ...plan.collision.map((filePath) => ({ filePath, outcome: 'collision' })),
      ...plan.kept.map((filePath) => ({ filePath, outcome: 'kept' })),
    ];

    for (const { filePath, outcome } of unresolved) {
      const entry = {
        path: filePath,
        class: ownershipClassOf(filePath),
        outcome,
        localContent: localContentByPath.get(filePath),
        incomingContent: incomingContentByPath.get(filePath),
        ...(baseContentByPath.has(filePath)
          ? { baseContent: baseContentByPath.get(filePath) }
          : {}),
      };
      const decision = await resolve(entry);
      if (!['overwrite', 'keep', 'resolved'].includes(decision)) {
        throw new Error(
          `resolve() must return 'overwrite', 'keep' or 'resolved' for ${filePath}, got: ${JSON.stringify(decision)}`,
        );
      }
      if (decision === 'resolved' && outcome !== 'conflict') {
        throw new Error(
          `resolve() answered 'resolved' for ${filePath}, but only a conflict can be marked resolved — it is a ${outcome}`,
        );
      }
      if (decision === 'overwrite') plan.resolved.push(filePath);
      if (decision === 'resolved') plan.markedResolved.push(filePath);
    }

    if (plan.markedResolved.length > 0) {
      const markedSet = new Set(plan.markedResolved);
      plan.conflict = plan.conflict.filter((filePath) => !markedSet.has(filePath));
      for (const filePath of plan.markedResolved) delete plan.conflictReason[filePath];
    }

    if (plan.resolved.length > 0) {
      const resolvedSet = new Set(plan.resolved);
      plan.conflict = plan.conflict.filter((filePath) => !resolvedSet.has(filePath));
      plan.collision = plan.collision.filter((filePath) => !resolvedSet.has(filePath));
      plan.kept = plan.kept.filter((filePath) => !resolvedSet.has(filePath));
      plan.defaultChanged = plan.defaultChanged.filter((filePath) => !resolvedSet.has(filePath));
      // The legacy-CLAUDE.md hint stops applying the moment a resolver sends CLAUDE.md to
      // incoming -- the headings it warned about are gone in the same run.
      if (resolvedSet.has('CLAUDE.md')) plan.hints = [];
      for (const filePath of plan.resolved) delete plan.conflictReason[filePath];
    }

    return finish();
  })();
}

/**
 * Builds `dist/` fresh into a scratch temp dir from `packageRoot`'s own source tree, hands its
 * path to `callback`, and always deletes the temp dir afterward — the one build seam shared by
 * `applyFromSource` and `diffAgainstShipped`, so `apply` and `diff` never depend on a pre-built
 * `dist/` already sitting on disk, and never depend on npm's `prepare` lifecycle script having
 * run.
 */
export function withBuiltDist({ packageRoot, manifest } = {}, callback) {
  if (!packageRoot) {
    throw new Error('withBuiltDist requires packageRoot');
  }

  const tempRoot = mkdtempSync(path.join(os.tmpdir(), 'seedling-dist-'));
  const cleanup = () => rmSync(tempRoot, { recursive: true, force: true });
  try {
    const distDir = path.join(tempRoot, 'dist');
    buildDist({ sourceDir: packageRoot, outDir: distDir, manifest });
    const result = callback(distDir);
    // `applyDist` returns a Promise only when it was given a `resolve` callback (see its
    // Resolver typedef) — everything else, `diffAgainstShipped` included, returns a plain
    // value here. Cleaning up synchronously in that ordinary case keeps every existing
    // caller's synchronous return untouched; a Promise instead defers cleanup until it
    // settles, so the temp dist dir survives for as long as the resolution pass still needs
    // to read from it.
    if (result instanceof Promise) {
      return result.finally(cleanup);
    }
    cleanup();
    return result;
  } catch (err) {
    cleanup();
    throw err;
  }
}

/**
 * Builds `dist/` from `packageRoot` (see `withBuiltDist`) and applies it to `targetDir`.
 */
export function applyFromSource({
  packageRoot,
  targetDir,
  ref = null,
  dryRun = false,
  manifest,
  resolve,
  forcePaths,
} = {}) {
  if (!packageRoot) {
    throw new Error('applyFromSource requires packageRoot');
  }

  return withBuiltDist({ packageRoot, manifest }, (distDir) =>
    applyDist({
      distDir,
      targetDir,
      ref,
      dryRun,
      // A caller-supplied manifest (tests only — production always builds from the real
      // MANIFEST) must also govern ownership classification, or a fixture manifest with
      // no `classes` at all would still classify against the real one.
      ...(manifest
        ? {
            ownershipClassOf: (filePath) => ownershipClass(manifest, filePath),
            retired: manifest.retired ?? {},
          }
        : {}),
      ...(resolve ? { resolve } : {}),
      ...(forcePaths ? { forcePaths } : {}),
    }),
  );
}

// Windows lets a CLI argument arrive with backslashes (`docs\agents\x.md`); every dist path
// apply, diff, and backfill work with is forward-slash (see listFilesRecursive), so a
// caller's path is normalized through this one helper rather than at each call site.
export function toDistPath(filePath) {
  return filePath.split('\\').join('/');
}

/**
 * Builds `dist/` from `packageRoot` (see `withBuiltDist`) and compares `filePath`'s copy in
 * `targetDir` against the freshly built version, read-only — no write, no marker, no base
 * blob. Returns one of:
 *
 * - `{ status: 'not-shipped' }` — `filePath` isn't in the built dist at all.
 * - `{ status: 'missing' }` — dist ships it, but `targetDir` doesn't have it.
 * - `{ status: 'current' }` — the two sides are equal once CRLF-only differences are
 *   normalized away (see `normalizeEol` — the same rule `applyDist` uses to decide a file
 *   was never edited).
 * - `{ status: 'differs', diff }` — a unified diff (see `unifiedDiff`) of the target's
 *   content (old side) against the incoming content (new side).
 */
export function diffAgainstShipped({ packageRoot, targetDir, filePath, manifest }) {
  if (!packageRoot) {
    throw new Error('diffAgainstShipped requires packageRoot');
  }
  if (!targetDir) {
    throw new Error('diffAgainstShipped requires targetDir');
  }
  if (!filePath) {
    throw new Error('diffAgainstShipped requires filePath');
  }

  const distPath = toDistPath(filePath);

  return withBuiltDist({ packageRoot, manifest }, (distDir) => {
    if (!listFilesRecursive(distDir).includes(distPath)) {
      return { status: 'not-shipped' };
    }

    const targetPath = path.join(targetDir, distPath);
    if (!existsSync(targetPath)) {
      return { status: 'missing' };
    }

    const localContent = normalizeEol(readFileSync(targetPath));
    const incomingContent = normalizeEol(readFileSync(path.join(distDir, distPath)));
    if (localContent.equals(incomingContent)) {
      return { status: 'current' };
    }

    const diff = unifiedDiff(localContent.toString('utf8'), incomingContent.toString('utf8'), {
      oldLabel: `${distPath} (yours)`,
      newLabel: `${distPath} (shipped)`,
    });
    return { status: 'differs', diff };
  });
}
