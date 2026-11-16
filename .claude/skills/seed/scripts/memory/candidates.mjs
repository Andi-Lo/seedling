/* eslint-disable */
// The candidates mode of `seed.mjs lessons`: one JSON record per live lesson, ranked by the
// evidence that a lesson calls for a change. `/seed improve` reads the records, and the
// maintainer's collection across consumer checkouts merges them in the same format.
import { SHORT_ID_LENGTH } from './digest.mjs';
import { GLOBAL_FEATURE } from './log/log-validation.mjs';

// A lesson run examines this many candidates from the top and builds at most this many; the
// `/seed improve` reference states both, and a parity test holds them equal.
export const CANDIDATES_EXAMINED = 3;
export const BUILDS_PER_RUN = 1;

function instant(date) {
  return date === null || date === undefined ? -Infinity : Date.parse(date);
}

function latestEvidence(row) {
  return Math.max(instant(row.lastApplied), instant(row.lastWrong));
}

/**
 * Orders rows by `wrong`, then `applied`, then the latest dated verdict, each descending, so a
 * lesson with neither count comes last. The supersede chain's length never orders: a sharpening
 * that only adds `paths` lengthens it as a miss does. Ties keep their input order.
 */
export function rankCandidates(rows) {
  return [...rows].sort(
    (a, b) => b.wrong - a.wrong || b.applied - a.applied || latestEvidence(b) - latestEvidence(a),
  );
}

// A `countApplied` row as a record; a record from a consumer's collection keeps its tags.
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
    chain: row.chain.length,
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
