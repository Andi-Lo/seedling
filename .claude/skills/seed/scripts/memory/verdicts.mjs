/* eslint-disable */
// The two verdicts an agent gives a Shown lesson — `Lesson <id8> applied: …` and
// `Lesson <id8> wrong: …` — and what close does with a ticket's Shown lessons: a trailer naming
// them, a list of those still without a verdict, and a hint for each wrong one.
import { SHORT_ID_LENGTH } from './digest.mjs';

export const VERDICT_LINE = /Lesson ([0-9a-f]{8}) (applied|wrong):/g;
export const SHOWN_TRAILER = /^Lessons-shown:(.*)$/gm;

export function verdictsIn(text) {
  return [...text.matchAll(VERDICT_LINE)].map((match) => ({ id8: match[1], verdict: match[2] }));
}

export function shownIn(text) {
  return [...text.matchAll(SHOWN_TRAILER)].flatMap((match) =>
    match[1].trim().split(/\s+/).filter(Boolean),
  );
}

function shortIds(entry) {
  return new Set(entry.chain.map((id) => id.slice(0, SHORT_ID_LENGTH)));
}

// `shownIds` are the full ids recorded when each lesson was shown; a lesson superseded since
// still matches through its chain. A shown id no live lesson holds (retracted since) is dropped.
export function planCloseLessons({ entries, shownIds, issueText }) {
  const shown = entries.filter((entry) => shownIds.some((id) => entry.chain.includes(id)));
  const verdicts = verdictsIn(issueText);
  const verdictFor = (entry, kind) =>
    verdicts.some((verdict) => verdict.verdict === kind && shortIds(entry).has(verdict.id8));
  return {
    trailer: shown.map((entry) => entry.id.slice(0, SHORT_ID_LENGTH)),
    missing: shown.filter((entry) => !verdictFor(entry, 'applied') && !verdictFor(entry, 'wrong')),
    wrong: entries.filter((entry) => verdictFor(entry, 'wrong')),
  };
}
