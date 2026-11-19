/* eslint-disable */
// Pure counting for `seed.mjs lessons`: how often each live lesson was shown, applied, and found
// wrong, read from the `Lessons-shown:` trailers close writes and the verdict lines agents write
// in Built sections and fix commit bodies. It counts lines that already exist, so the log needs
// no extra record and nothing is written on read.
import { SHORT_ID_LENGTH } from './digest.mjs';
import { lessonLabel } from './recall/catalog.mjs';
import { shownIn, verdictsIn } from './verdicts.mjs';

// Commit dates carry the committer's offset, so compare instants, never strings.
function latestDate(citations) {
  return citations.reduce(
    (latest, { date }) =>
      latest === null || Date.parse(date) > Date.parse(latest) ? date : latest,
    null,
  );
}

/**
 * Counts per entry. `sources` are `{ text, date }` pieces of text (an Issue file, a commit body)
 * with the ISO date they were written. A line citing any id on a lesson's supersede chain counts
 * toward the record that now holds it; `wrongIds` keeps the id each wrong line cited. Returns rows sorted with never-applied lessons first,
 * oldest first, then by the date of their latest application.
 */
export function countApplied(entries, sources) {
  const citations = [];
  const shownIds = [];
  for (const { text, date } of sources) {
    for (const { id8, verdict } of verdictsIn(text)) citations.push({ id8, verdict, date });
    shownIds.push(...shownIn(text));
  }
  const rows = entries.map((entry) => {
    const ids = new Set(entry.chain.map((id) => id.slice(0, SHORT_ID_LENGTH)));
    const mine = citations.filter((citation) => ids.has(citation.id8));
    const cited = mine.filter((citation) => citation.verdict === 'applied');
    const misses = mine.filter((citation) => citation.verdict !== 'applied');
    const shown = shownIds.filter((id8) => ids.has(id8)).length;
    return {
      ...entry,
      applied: cited.length,
      lastApplied: latestDate(cited),
      lastWrong: latestDate(misses),
      shown,
      wrong: misses.length,
      wrongIds: misses.map((citation) => citation.id8),
    };
  });
  return rows.sort((a, b) => {
    if ((a.applied === 0) !== (b.applied === 0)) return a.applied === 0 ? -1 : 1;
    const keyA = Date.parse(a.applied === 0 ? a.ts : a.lastApplied);
    const keyB = Date.parse(b.applied === 0 ? b.ts : b.lastApplied);
    return keyA - keyB;
  });
}

/**
 * Renders the rows as a header line and one line per lesson, its content in full. Shown sets the
 * count apart: a lesson shown often and never applied needs a narrower `paths` or a sharper When,
 * one never shown a better trigger. A forked lesson names its other branches for the Lesson sweep
 * to merge.
 */
export function formatLessons(rows) {
  const never = rows.filter((row) => row.applied === 0).length;
  const unseen = rows.filter((row) => row.shown === 0).length;
  const header = `${rows.length} live lesson(s), ${never} never applied, ${unseen} never shown`;
  const lines = rows.map((row) => {
    const use =
      row.applied === 0
        ? 'never applied'
        : `applied ${row.applied}, last ${row.lastApplied.slice(0, 10)}`;
    const forks = (row.forkedWith ?? []).map((id) => id.slice(0, SHORT_ID_LENGTH));
    const fork = forks.length > 0 ? `, forked with ${forks.join(', ')}` : '';
    return `- [${lessonLabel(row)}] ${use}, shown ${row.shown}, wrong ${row.wrong}${fork} · ${row.content}`;
  });
  return [header, ...lines].join('\n');
}
