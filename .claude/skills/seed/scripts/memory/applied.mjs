/* eslint-disable */
// Pure counting for `seed.mjs lessons`: how often each live lesson was applied, read from the
// `Lesson <id8> applied:` lines agents write in Built sections and fix commit bodies. It counts
// lines that already exist, so the log needs no extra record and nothing is written on read.
import { SHORT_ID_LENGTH, entryLabel } from './digest.mjs';

export const APPLIED_LINE = /Lesson ([0-9a-f]{8}) applied:/g;

/**
 * Counts applied lines per digest entry. `sources` are `{ text, date }` pieces of text (an Issue
 * file, a commit body) with the ISO date they were written. A line citing any id on a lesson's
 * supersede chain counts toward the record that now holds it. Returns rows sorted with
 * never-applied lessons first, oldest first, then by the date of their latest application.
 */
export function countApplied(entries, sources) {
  const citations = [];
  for (const { text, date } of sources) {
    for (const match of text.matchAll(APPLIED_LINE)) citations.push({ id8: match[1], date });
  }
  const rows = entries.map((entry) => {
    const ids = new Set(entry.chain.map((id) => id.slice(0, SHORT_ID_LENGTH)));
    const cited = citations.filter((citation) => ids.has(citation.id8));
    // Commit dates carry the committer's offset, so compare instants, never strings.
    const last = cited.reduce(
      (latest, { date }) =>
        latest === null || Date.parse(date) > Date.parse(latest) ? date : latest,
      null,
    );
    return { ...entry, applied: cited.length, lastApplied: last };
  });
  return rows.sort((a, b) => {
    if ((a.applied === 0) !== (b.applied === 0)) return a.applied === 0 ? -1 : 1;
    const keyA = Date.parse(a.applied === 0 ? a.ts : a.lastApplied);
    const keyB = Date.parse(b.applied === 0 ? b.ts : b.lastApplied);
    return keyA - keyB;
  });
}

const CONTENT_WIDTH = 100;

/** Renders the rows as a header line and one line per lesson. */
export function formatLessons(rows) {
  const never = rows.filter((row) => row.applied === 0).length;
  const header = `${rows.length} live lesson(s), ${never} never applied`;
  const lines = rows.map((row) => {
    const use =
      row.applied === 0
        ? 'never applied'
        : `applied ${row.applied}, last ${row.lastApplied.slice(0, 10)}`;
    const content =
      row.content.length > CONTENT_WIDTH ? `${row.content.slice(0, CONTENT_WIDTH)}…` : row.content;
    return `- [${entryLabel(row)}] ${use} · ${content}`;
  });
  return [header, ...lines].join('\n');
}
