/* eslint-disable */
// The Lesson catalog: one line per live lesson, telling an agent what the memory log holds
// without any lesson's body. `seed.mjs lesson <id8>` prints a body.
import { entryLabel } from '../digest.mjs';

export const SUMMARY_LENGTH = 150;

// Claude Code cuts one `additionalContext` string at 10,000 characters and hands the agent only a
// 2,000-character preview of the rest, so hook text stays under this.
export const CONTEXT_BUDGET = 9000;

// The When says when a lesson applies, which is what the catalog line is for. A lesson written
// before the When / Do / Check / Because shape shows the opening of its content instead.
export function lessonSummary(content) {
  const flat = content.replace(/\s+/g, ' ').trim();
  const when = /^When:\s*(.*?)\s*(?:\bDo:|$)/.exec(flat);
  const text = when && when[1] ? when[1] : flat;
  if (text.length <= SUMMARY_LENGTH) return text;
  const cut = text.slice(0, SUMMARY_LENGTH);
  // A space right after the cut means its last word is whole.
  const boundary = text[SUMMARY_LENGTH] === ' ' ? SUMMARY_LENGTH : cut.lastIndexOf(' ');
  return `${(boundary > 0 ? cut.slice(0, boundary) : cut).trimEnd()}…`;
}

// A stale lesson names files the tree no longer holds: a tombstone candidate, flagged so no agent
// trusts it unread.
export function lessonLabel(entry) {
  return entry.stale ? `${entryLabel(entry)} stale` : entryLabel(entry);
}

export function formatLesson(entry) {
  const lines = [`[${lessonLabel(entry)}] feature: ${entry.feature}`];
  if (entry.paths?.length > 0) lines.push(`paths: ${entry.paths.join(', ')}`);
  lines.push(entry.content);
  return lines.join('\n');
}

export function catalogLine(entry) {
  return `- [${lessonLabel(entry)}] ${lessonSummary(entry.content)}`;
}

export function lessonCount(count) {
  return count === 1 ? '1 lesson' : `${count} lessons`;
}

function header(count) {
  return (
    `Lesson catalog: ${lessonCount(count)} in this repository's memory log. \`seed.mjs lesson <id8>\` prints ` +
    'one in full; a lesson with `paths` arrives in full when you touch a matching file.'
  );
}

// Returns `null` for no lessons. With a `budget`, the oldest lines give way to one line naming
// how many more `seed.mjs lesson` lists, so the text never crosses it.
export function formatCatalog(entries, { budget = Infinity } = {}) {
  if (entries.length === 0) return null;
  const lines = entries.map(catalogLine);
  const full = [header(entries.length), ...lines].join('\n');
  if (full.length <= budget) return full;

  const kept = [header(entries.length)];
  let length = kept[0].length;
  for (const [index, line] of lines.entries()) {
    const rest = `- … ${lines.length - index} more: \`seed.mjs lesson\` lists every lesson.`;
    if (length + 1 + line.length + 1 + rest.length > budget) {
      kept.push(rest);
      break;
    }
    kept.push(line);
    length += 1 + line.length;
  }
  return kept.join('\n');
}
