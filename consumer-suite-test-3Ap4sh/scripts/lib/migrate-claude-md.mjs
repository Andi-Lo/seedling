import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { withBuiltDist } from './dist-apply.mjs';

// A shipped CLAUDE.md's top-level sections start with a line reading exactly "## Heading" —
// "### Subheading" also starts with "##" but isn't a top-level boundary, so the negative
// lookahead excludes it.
const TOP_LEVEL_HEADING = /^## (?!#).*$/gm;

/**
 * Splits `content` into its top-level (`## `) sections. Each entry's `text` runs from its
 * heading line up to (but not including) the next top-level heading, or the end of the
 * string for the last one — an exact, non-overlapping partition of `content`, so
 * concatenating every `text` in order reproduces `content` byte-for-byte. Content before the
 * first heading (there is none in a shipped CLAUDE.md, but nothing here assumes that) is
 * dropped — it isn't part of any section and never carries a heading to report.
 */
export function splitTopLevelSections(content) {
  const matches = [...content.matchAll(TOP_LEVEL_HEADING)];
  return matches.map((match, index) => {
    const start = match.index;
    const end = index + 1 < matches.length ? matches[index + 1].index : content.length;
    return { heading: match[0], text: content.slice(start, end) };
  });
}

/**
 * Pure planning + rewrite step for `seedling migrate claude-md` (see
 * .seed/issues/apply-ownership/spec.md, stories 23-24). `legacyContent` is the shipped
 * CLAUDE.md text at the version the consumer's file was written against — never a
 * hard-coded heading list, so a consumer who skipped several releases still matches what
 * they actually received. `targetContent` is the consumer's current CLAUDE.md.
 *
 * A legacy section is removed only when it appears in `targetContent` byte-for-byte; a
 * legacy section whose heading appears in `targetContent` but whose content doesn't match
 * exactly (the consumer lightly edited it) makes the whole run a no-op — removing every
 * exact match while leaving an edited section in place would silently drop a customization,
 * so an unmatched heading blocks the write entirely rather than being skipped on its own. A
 * legacy heading absent from `targetContent` altogether was never in this file and is
 * ignored.
 *
 * Returns `{ changed, removed, unmatched, newContent }`. `changed` is true only when at
 * least one section was actually removed (`unmatched` empty and `removed` non-empty);
 * `newContent` is `targetContent` with every removed section's exact text excised, byte
 * ranges spliced out in place so everything else — the consumer's own headings, blank
 * lines, trailing newline — survives untouched. When `changed` is false, `newContent`
 * equals `targetContent`.
 */
export function migrateClaudeMd({ legacyContent, targetContent }) {
  const sections = splitTopLevelSections(legacyContent.toString('utf8'));
  const target = targetContent.toString('utf8');

  const removedRanges = [];
  const removed = [];
  const unmatched = [];

  for (const { heading, text } of sections) {
    const matchIndex = target.indexOf(text);
    if (matchIndex !== -1) {
      removedRanges.push([matchIndex, matchIndex + text.length]);
      removed.push(heading);
      continue;
    }

    const headingLine = new RegExp(`^${escapeRegExp(heading)}$`, 'm');
    if (headingLine.test(target)) {
      unmatched.push(heading);
    }
  }

  if (unmatched.length > 0 || removed.length === 0) {
    return { changed: false, removed: [], unmatched, newContent: target };
  }

  removedRanges.sort((a, b) => a[0] - b[0]);
  let newContent = '';
  let cursor = 0;
  for (const [start, end] of removedRanges) {
    newContent += target.slice(cursor, start);
    cursor = end;
  }
  newContent += target.slice(cursor);

  return { changed: true, removed, unmatched: [], newContent };
}

function escapeRegExp(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Runs `migrateClaudeMd` against `targetDir/CLAUDE.md`, writing the result only when
 * something was actually removed. Never touches the file otherwise — an unmatched section
 * or nothing to do both leave it byte-identical, unwritten.
 */
export function migrateClaudeMdFile({ legacyContent, targetDir }) {
  const targetPath = path.join(targetDir, 'CLAUDE.md');
  if (!existsSync(targetPath)) {
    return { changed: false, removed: [], unmatched: [], newContent: null };
  }

  const targetContent = readFileSync(targetPath, 'utf8');
  const result = migrateClaudeMd({ legacyContent, targetContent });

  if (result.changed) {
    writeFileSync(targetPath, result.newContent);
  }

  return result;
}

/**
 * Builds `dist/` from `packageRoot` (see `withBuiltDist` in dist-apply.mjs) — the currently
 * installed seedling, the previously pinned version a legacy CLAUDE.md was written against
 * — reads its shipped `CLAUDE.md` as `legacyContent`, and runs `migrateClaudeMdFile` against
 * `targetDir`.
 */
export function migrateClaudeMdFromSource({ packageRoot, targetDir, manifest } = {}) {
  if (!packageRoot) {
    throw new Error('migrateClaudeMdFromSource requires packageRoot');
  }
  if (!targetDir) {
    throw new Error('migrateClaudeMdFromSource requires targetDir');
  }

  return withBuiltDist({ packageRoot, manifest }, (distDir) => {
    const legacyPath = path.join(distDir, 'CLAUDE.md');
    if (!existsSync(legacyPath)) {
      return { changed: false, removed: [], unmatched: [], newContent: null };
    }
    const legacyContent = readFileSync(legacyPath, 'utf8');
    return migrateClaudeMdFile({ legacyContent, targetDir });
  });
}
