/* eslint-disable */
// The Shown-lesson record and the Path trigger's decision. A lesson is shown in full once per
// session and agent; the record keeps each showing with the ticket bound at the time, or the ticket
// the session claims next, which close reads for its `Lessons-shown:` trailer.
//
// One exception to pure: `readRecall`/`writeRecall`, the record's file I/O, as `state.mjs` owns
// its marker reader.
import { readFileSync, renameSync, writeFileSync } from 'node:fs';
import { entryLabel, SHORT_ID_LENGTH } from '../digest.mjs';
import { CONTEXT_BUDGET } from './catalog.mjs';
import { matchesPaths } from './paths.mjs';
import { localStatePath } from '../../tracker/local-state.mjs';

const RECALL_FILE = 'recall.json';
const PRUNE_AFTER_DAYS = 14;

export function readRecall(root) {
  try {
    const parsed = JSON.parse(readFileSync(localStatePath(root, RECALL_FILE), 'utf8'));
    return Array.isArray(parsed?.shown) ? parsed : { shown: [] };
  } catch {
    return { shown: [] };
  }
}

// Parallel tool calls run one hook process each. A rename replaces the file whole, so a reader
// never sees it half written and mistakes it for an empty record.
export function writeRecall(root, store) {
  const target = localStatePath(root, RECALL_FILE);
  const temporary = `${target}.${process.pid}.tmp`;
  writeFileSync(temporary, JSON.stringify(store, null, 2) + '\n');
  renameSync(temporary, target);
}

// A showing under the same `toolUseId` is the same tool event delivered twice, so it does not
// count: the hook gives the same answer both times. A `rearmed` showing left the context with a
// compaction or a clear.
function alreadyShown(store, { session, agent, id, toolUseId }) {
  return store.shown.some(
    (shown) =>
      shown.session === session &&
      shown.agent === agent &&
      shown.id === id &&
      !shown.rearmed &&
      !(toolUseId && shown.toolUseId === toolUseId),
  );
}

function sameShowing(a, b) {
  return (
    a.session === b.session &&
    a.agent === b.agent &&
    a.id === b.id &&
    (a.toolUseId ?? null) === (b.toolUseId ?? null) &&
    a.via === b.via &&
    !a.rearmed
  );
}

// Adds the showings not yet recorded. Returns the same `store` when nothing is new, so a caller
// writes the file only on a new object.
export function recordShown(store, showings) {
  const fresh = showings.filter(
    (showing) => !store.shown.some((existing) => sameShowing(existing, showing)),
  );
  return fresh.length === 0 ? store : { ...store, shown: [...store.shown, ...fresh] };
}

// The main agent's context is gone after a compaction or a clear, so its lessons may fire again.
// Close still reads the rearmed showings. Returns the same `store` when nothing was armed.
export function rearm(store, session) {
  if (!store.shown.some((shown) => shown.session === session && !shown.agent && !shown.rearmed)) {
    return store;
  }
  return {
    ...store,
    shown: store.shown.map((shown) =>
      shown.session === session && !shown.agent ? { ...shown, rearmed: true } : shown,
    ),
  };
}

// Drops showings older than 14 days. Returns the same `store` when none is that old.
export function prune(store, now) {
  const cutoff = Date.parse(now) - PRUNE_AFTER_DAYS * 24 * 60 * 60 * 1000;
  const kept = store.shown.filter((shown) => Date.parse(shown.at) >= cutoff);
  return kept.length === store.shown.length ? store : { ...store, shown: kept };
}

// A misfire, a correct lesson on a file it is not about, needs no line: the shown count, set
// against the applied count, already exposes it, and `wrong` would send a correct lesson to be
// rewritten.
function verdictHint(id8) {
  return (
    `If it changes your work, write \`Lesson ${id8} applied: <the evidence its Check names>\`. ` +
    `If its content is false for work it fits, write \`Lesson ${id8} wrong: <why>\`. ` +
    'If it does not fit this work, write nothing.'
  );
}

function render(entry, file) {
  const id8 = entry.id.slice(0, SHORT_ID_LENGTH);
  return [
    `Lesson [${entryLabel(entry)}] from the memory log, about \`${file}\`:`,
    entry.content,
    verdictHint(id8),
  ].join('\n');
}

// Names the matches left over by short id, one line, so its length stays small enough to reserve.
function restLine(file, rest) {
  const ids = rest.map((entry) => entry.id.slice(0, SHORT_ID_LENGTH)).join(', ');
  return `More lessons match \`${file}\`; \`seed.mjs lesson <id8>\` prints each: ${ids}`;
}

// Lessons whose `paths` match `file` and that this agent has not been shown, in catalog order,
// rendered in full while each still leaves room for the line naming the rest. Returns the context
// (or null) and the record with each full showing added.
export function planRecall({ entries, store, file, session, agent, ticket, toolUseId, now }) {
  const due = entries.filter(
    (entry) =>
      matchesPaths(entry.paths, file) &&
      !alreadyShown(store, { session, agent, id: entry.id, toolUseId }),
  );
  if (due.length === 0) return { context: null, store };

  const blocks = [];
  const shown = [];
  let length = 0;
  for (const [index, entry] of due.entries()) {
    const block = render(entry, file);
    const after = due.slice(index + 1);
    const reserve = after.length > 0 ? restLine(file, after).length + 2 : 0;
    if (length + block.length + 2 + reserve > CONTEXT_BUDGET) {
      blocks.push(restLine(file, due.slice(index)));
      break;
    }
    blocks.push(block);
    shown.push(entry);
    length += block.length + 2;
  }

  const showings = shown.map((entry) =>
    showing(entry, { session, agent, ticket, now }, { via: 'path', file, toolUseId }),
  );
  return { context: blocks.join('\n\n'), store: recordShown(store, showings) };
}

// One recorded showing. `seed.mjs lesson` passes no `agent`: a Bash call carries no agent id.
function showing(entry, { session, agent = null, ticket, now }, { via, file, toolUseId = null }) {
  return { id: entry.id, at: now, session, agent, ticket, via, file, toolUseId };
}

// `seed.mjs lesson <id8>` opened `entry`: a Shown lesson, so a Host without hooks still feeds the
// shown count. Returns the same `store` when this session already opened it.
export function recordOpened(store, entry, context) {
  return recordShown(store, [showing(entry, context, { via: 'lesson' })]);
}

// Binds `session`'s showings that have no ticket to the ticket it now claims. A lesson read while
// preparing the work is shown only once per agent, so this is its one chance to reach a trailer.
// A rearmed showing left the context before the claim, so it stays unbound. Returns the same
// `store` when nothing is bound.
export function claimShown(store, session, ticket) {
  const unclaimed = (shown) => shown.session === session && shown.ticket === null && !shown.rearmed;
  if (!store.shown.some(unclaimed)) return store;
  return {
    ...store,
    shown: store.shown.map((shown) => (unclaimed(shown) ? { ...shown, ticket } : shown)),
  };
}

// The lesson ids shown while `ticket` was bound, in the order first shown, without repeats.
export function shownForTicket(store, ticket) {
  const ids = [];
  for (const shown of store.shown) {
    if (shown.ticket === ticket && !ids.includes(shown.id)) ids.push(shown.id);
  }
  return ids;
}
