/* eslint-disable */
// The candidates mode of `seed.mjs lessons`: one JSON record per live lesson, ranked by the
// evidence that a lesson calls for a change. `/seed improve` reads the records, and a candidates
// file it is given holds records in the same format.
import { SHORT_ID_LENGTH } from './digest.mjs';
import { GLOBAL_FEATURE, missingLessonLabel } from './log/log-validation.mjs';

// A lesson run examines this many candidates from the top and takes at most this many to a
// proposal; the `/seed improve` reference states both, and a parity test holds them equal.
export const CANDIDATES_EXAMINED = 3;
export const BUILDS_PER_RUN = 1;

function instant(date) {
  return date === null || date === undefined ? -Infinity : Date.parse(date);
}

function latestEvidence(row) {
  return Math.max(instant(row.lastApplied), instant(row.lastWrong));
}

// The Lesson sweep answers a miss by sharpening the lesson, so a sharpened wording counts at least
// one miss. A sharpening rewrites a wording that already has the lesson shape: a rewrite into the
// shape is a reformat, and a supersede that changes only `paths` rewrites nothing.
function wordings(row) {
  return row.history.map((link, index, links) => {
    const id = link.id.slice(0, SHORT_ID_LENGTH);
    const wrong = row.wrongIds.filter((cited) => cited === id).length;
    const next = links[index + 1];
    const sharpened =
      next !== undefined &&
      next.content !== link.content &&
      missingLessonLabel(link.content ?? '') === null;
    return {
      id,
      ts: link.ts,
      wrong,
      misses: Math.max(wrong, sharpened ? 1 : 0),
      content: link.content,
    };
  });
}

// The misses the log records, summed over the wordings; misfires and Trackbacks are left to the
// reader of `history`.
function missesOf(row) {
  return wordings(row).reduce((sum, link) => sum + link.misses, 0);
}

/**
 * Orders candidate records by `misses`, then `applied`, then the latest dated verdict, each
 * descending, so a lesson with no evidence comes last. Ties keep their input order.
 */
export function rankCandidates(records) {
  return [...records].sort(
    (a, b) => b.misses - a.misses || b.applied - a.applied || latestEvidence(b) - latestEvidence(a),
  );
}

// Each record on the supersede chain, oldest first, with the count of wrong lines citing it. The
// newest wording is the record's `content`, so the last link leaves it out.
function historyOf(row) {
  return wordings(row).map(({ id, ts, wrong, content }, index, links) =>
    index === links.length - 1 ? { id, ts, wrong } : { id, ts, wrong, content },
  );
}

// A `countApplied` row as a candidates record.
export function candidateRecord(row) {
  return {
    id: row.id.slice(0, SHORT_ID_LENGTH),
    type: row.type,
    feature: row.feature,
    repoGlobal: row.feature === GLOBAL_FEATURE,
    paths: row.paths ?? [],
    applied: row.applied,
    lastApplied: row.lastApplied,
    shown: row.shown,
    wrong: row.wrong,
    lastWrong: row.lastWrong,
    misses: missesOf(row),
    history: historyOf(row),
    content: row.content,
  };
}

export function formatCandidates(records) {
  return records.map((record) => JSON.stringify(record)).join('\n');
}

// Reads records in the format `formatCandidates` writes; blank lines are skipped.
export function parseCandidates(text) {
  return text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => JSON.parse(line));
}
