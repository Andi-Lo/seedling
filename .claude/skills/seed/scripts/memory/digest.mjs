/* eslint-disable */
// Pure reading of the memory log: resolves `supersede`/`tombstone` control records into the
// current form of each lesson, collapses duplicate lines by `id` (a `union` merge can duplicate a
// committed line — see .gitattributes), and sorts newest-first by `ts`. The catalog, `seed.mjs
// lesson`, and `seed.mjs lessons` all read through it.
import {
  CONTROL_TYPES,
  GLOBAL_FEATURE,
  LESSON_TYPES,
  RECORD_TYPES,
} from './log/log-validation.mjs';

// The short id an agent cites in an applied line.
export const SHORT_ID_LENGTH = 8;

// Parses one raw JSONL line into a normalized record, or `null` for anything the read path can't
// safely use: malformed JSON, a non-object, an unknown/missing `type`, a missing `id`/`ts`, or a
// control record with no usable `supersedes` target. Skipping rather than throwing is deliberate
// — the `Stop` gate (seed-validate-memory.mjs) is what polices schema validity on write; the read
// path only has to not crash on a line that slipped through some other way (a hand-edit, a
// pre-guardrail entry, a future schema change).
function parseRecord(line) {
  const trimmed = line.trim();
  if (trimmed === '') return null;

  let record;
  try {
    record = JSON.parse(trimmed);
  } catch {
    return null;
  }
  if (record === null || typeof record !== 'object' || Array.isArray(record)) return null;
  if (typeof record.id !== 'string' || record.id === '') return null;
  if (typeof record.ts !== 'string' || record.ts === '') return null;
  if (!RECORD_TYPES.includes(record.type)) return null;
  if (
    CONTROL_TYPES.includes(record.type) &&
    (typeof record.supersedes !== 'string' || record.supersedes === '')
  ) {
    return null; // a control record with no valid target can't do anything — treat as malformed
  }

  return record;
}

// Parses a whole log (string content, or an already-split array of lines) into deduplicated
// records keyed by `id` — a `union` merge can duplicate an already-committed line verbatim, so
// the same `id` appearing on more than one line collapses to a single record. Malformed lines are
// dropped silently (see `parseRecord`). File order is never trusted, per `.gitattributes`' `merge
// = union` on `.seed/memory/*.jsonl` — a later line in the same input isn't necessarily newer, so
// which of two same-`id` lines "wins" here is arbitrary; in practice they're byte-identical (the
// same line duplicated by a merge), so it never matters which is kept.
function parseAndDedupe(input) {
  const lines = Array.isArray(input) ? input : input.split('\n');
  const byId = new Map();
  for (const line of lines) {
    const record = parseRecord(line);
    if (record) byId.set(record.id, record);
  }
  return byId;
}

// Resolves a base lesson id to whichever id currently holds its live content: itself, if nothing
// targets it; the far end of a chain of `supersede` records; or `null` if the chain ends in a
// `tombstone`. `controlsByTarget` holds at most one control per target id (the caller already
// picked a winner for a doubly-targeted id). A control whose own target isn't a record known to
// this log (e.g. it lives on a branch that hasn't merged here yet) is simply inert — nothing to
// redirect away from, so resolution never reaches it; that's this function's "no error" handling
// for an absent target. A cycle (which valid data should never produce) is broken by `seen`
// rather than looping forever.
// `seen` collects every id on the chain, so the caller also learns which ids an applied line may
// cite for this lesson.
function resolveLiveId(id, controlsByTarget, seen = new Set()) {
  if (seen.has(id)) return null;
  seen.add(id);

  const control = controlsByTarget.get(id);
  if (!control) return id;
  if (control.type === 'tombstone') return null;
  return resolveLiveId(control.id, controlsByTarget, seen);
}

// Keys each control record by the id it targets. When two name the same target (a `union` merge
// of two branches that each corrected one lesson), the newest by `ts` wins.
function controlsByTargetOf(byId) {
  const controlsByTarget = new Map();
  for (const record of byId.values()) {
    if (!CONTROL_TYPES.includes(record.type)) continue;
    const existing = controlsByTarget.get(record.supersedes);
    if (!existing || record.ts > existing.ts) controlsByTarget.set(record.supersedes, record);
  }
  return controlsByTarget;
}

// A lesson with no `feature` reads as repo-global. The write path refuses those, so they can only
// be pre-change entries, hand-edits, or another tool's writes; refusing them on read would turn a
// loud write-time error into silence months later.
function scopeOf(record) {
  return record.feature === undefined ? GLOBAL_FEATURE : record.feature;
}

// The type and feature are the original lesson's: a `supersede` record's own type is control
// metadata. `paths` comes from the newest record on the chain that sets it, so a sharpening that
// omits the field keeps the trigger, and an empty array clears it.
function toEntry(record, live, chain, byId) {
  const ids = [...chain];
  const withPaths = ids
    .map((id) => byId.get(id))
    .reverse()
    .find((link) => Array.isArray(link?.paths));
  return {
    id: live.id,
    type: record.type,
    content: live.content ?? '',
    ts: live.ts,
    chain: ids,
    feature: scopeOf(record),
    paths: withPaths ? withPaths.paths : [],
  };
}

// Returns the live lessons with `supersede`/`tombstone` applied, deduplicated by `id`, newest
// first. With a `feature`, keeps that feature's lessons and the repo-global ones; `feature: null`
// keeps every lesson.
export function liveLessons(input, { feature }) {
  const byId = parseAndDedupe(input);
  const controlsByTarget = controlsByTargetOf(byId);

  const entries = [];
  for (const record of byId.values()) {
    if (!LESSON_TYPES.includes(record.type)) continue;
    const scope = scopeOf(record);
    if (feature !== null && scope !== feature && scope !== GLOBAL_FEATURE) continue;

    const chain = new Set();
    const liveId = resolveLiveId(record.id, controlsByTarget, chain);
    if (liveId === null) continue;
    entries.push(toEntry(record, byId.get(liveId), chain, byId));
  }

  entries.sort((a, b) => (a.ts < b.ts ? 1 : a.ts > b.ts ? -1 : 0));
  return entries;
}

// Finds the lesson whose supersede chain holds an id starting with `idPrefix`, so an id cited in
// an old Issue still leads to the current lesson. Returns `{ status: 'live', entry }`,
// `{ status: 'retracted', id, reason }` for a tombstoned chain, `{ status: 'ambiguous', ids }`
// when the prefix names more than one lesson, or `{ status: 'missing' }`.
export function findLesson(input, idPrefix) {
  const prefix = idPrefix.toLowerCase();
  const byId = parseAndDedupe(input);
  const controlsByTarget = controlsByTargetOf(byId);

  const matches = [];
  for (const record of byId.values()) {
    if (!LESSON_TYPES.includes(record.type)) continue;
    const chain = new Set();
    const liveId = resolveLiveId(record.id, controlsByTarget, chain);
    if (![...chain].some((id) => id.startsWith(prefix))) continue;
    if (liveId === null) {
      const tombstone = controlsByTarget.get([...chain].at(-1));
      matches.push({ status: 'retracted', id: record.id, reason: tombstone?.reason ?? null });
    } else {
      matches.push({ status: 'live', entry: toEntry(record, byId.get(liveId), chain, byId) });
    }
  }

  if (matches.length === 0) return { status: 'missing' };
  if (matches.length > 1) {
    return { status: 'ambiguous', ids: matches.map((match) => match.entry?.id ?? match.id) };
  }
  return matches[0];
}

// The short id is what an agent cites; `repo-global` marks a lesson whose truth belongs to the
// repository rather than to the feature that found it.
export function entryLabel(entry) {
  const id = entry.id.slice(0, SHORT_ID_LENGTH);
  return entry.feature === GLOBAL_FEATURE
    ? `repo-global ${entry.type} ${id}`
    : `${entry.type} ${id}`;
}
