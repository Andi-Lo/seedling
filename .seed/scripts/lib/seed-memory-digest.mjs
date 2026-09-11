// Seedling's, overwritten on every apply -- local edits are lost. Project changes go to CLAUDE.md.
// Pure digest-building for the agent-memory read path — the log's only read surface in this
// version. Given raw log lines and a `feature` filter, resolves live `supersede`/`tombstone`
// control records into the current, corrected form of each lesson, collapses duplicate lines by
// `id` (a `union` merge can duplicate an already-committed line — see .gitattributes), and returns
// the result sorted newest-first by `ts`. `seed-start.mjs`'s digest call is the thin I/O shim:
// read the log off disk, resolve the state gate, call `buildDigest`/`formatDigest` here, print.
// See .seed/issues/agent-memory/spec.md's "Read path & digest" and wayfinder ticket
// .seed/issues/agent-memory/issues/07-the-read-path-and-bloat-control.md's "Answer".
import {
  CONTROL_TYPES,
  GLOBAL_FEATURE,
  LESSON_TYPES,
  RECORD_TYPES,
} from './seed-memory-validate.mjs';

// The size anchor past which the digest asks for condensing — a sane trigger point, not a hard
// requirement (see docs/adr/0005-agent-memory-is-self-contained.md for why the hint points at
// the shipped control records rather than a dedicated command).
export const DIGEST_LINE_ANCHOR = 200;
export const DIGEST_BYTE_ANCHOR = 25_000;

export const CONSOLIDATE_HINT =
  'This digest has grown past the recommended size — condense it by superseding or tombstoning ' +
  'stale lessons via /remember.';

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
function resolveLiveId(id, controlsByTarget, seen = new Set()) {
  if (seen.has(id)) return null;
  seen.add(id);

  const control = controlsByTarget.get(id);
  if (!control) return id;
  if (control.type === 'tombstone') return null;
  return resolveLiveId(control.id, controlsByTarget, seen);
}

// Given raw log lines/content and the claimed ticket's `feature`, returns the live digest:
// lessons scoped to that feature, with `supersede`/`tombstone` applied, deduplicated by `id`,
// sorted newest-first by `ts`. A lesson is in scope when its `feature` matches exactly, or when
// it is repo-global (`GLOBAL_FEATURE`) — one that holds regardless of which feature is claimed.
//
// A lesson with no `feature` at all is read as repo-global too. The write path refuses those (see
// seed-memory-validate.mjs), so they can only be pre-change entries, hand-edits, or another tool's
// writes — a frozen set that can only shrink. Surfacing them is deliberate: refusing on write is a
// loud error while the author is present to fix it, whereas refusing on read is silence months
// later with nobody watching. See ticket 19's "Resolution" for the full argument.
export function buildDigest(input, { feature }) {
  const byId = parseAndDedupe(input);

  const controlsByTarget = new Map();
  for (const record of byId.values()) {
    if (!CONTROL_TYPES.includes(record.type)) continue;
    const existing = controlsByTarget.get(record.supersedes);
    // When more than one control names the same target (shouldn't normally happen, but a `union`
    // merge of two branches that each corrected the same lesson could produce it), the newest by
    // `ts` wins — the same recency rule the digest applies everywhere else.
    if (!existing || record.ts > existing.ts) controlsByTarget.set(record.supersedes, record);
  }

  const entries = [];
  for (const record of byId.values()) {
    if (!LESSON_TYPES.includes(record.type)) continue;
    const scope = record.feature === undefined ? GLOBAL_FEATURE : record.feature;
    if (scope !== feature && scope !== GLOBAL_FEATURE) continue;

    const liveId = resolveLiveId(record.id, controlsByTarget);
    if (liveId === null) continue; // tombstoned, directly or via a chain

    const live = byId.get(liveId);
    if (!live) continue; // defensive — resolveLiveId only ever returns ids present in byId

    entries.push({
      id: live.id,
      // The grouping/display type is always the original lesson's — a `supersede` record's own
      // `type` ("supersede") is control metadata, not a display category.
      type: record.type,
      content: live.content ?? '',
      ts: live.ts,
      // Normalized, not raw: an untagged lesson reports itself as global, so everything downstream
      // (formatEntry's marker included) has one representation of "shows up everywhere".
      feature: scope,
    });
  }

  entries.sort((a, b) => (a.ts < b.ts ? 1 : a.ts > b.ts ? -1 : 0));
  return entries;
}

// A global lesson is marked so a reader can tell it apart from the claimed feature's own — it is
// in this digest because it is in every digest, not because it came from here.
function formatEntry(entry) {
  const label = entry.feature === GLOBAL_FEATURE ? `repo-global ${entry.type}` : entry.type;
  return `- [${label}] ${entry.content}\n    ${entry.ts}`;
}

// Renders a digest for an agent reader: compact, one entry over a couple of lines (type + content
// + ts), never a JSON dump. Returns `null` for an empty digest — `seed-start.mjs` prints nothing
// rather than an empty "no lessons" block, keeping quiet the common case (a feature with no memory
// yet). Appends the one-line condense hint once the rendered text crosses the
// ~200-line/~25KB size anchor above.
export function formatDigest(entries) {
  if (entries.length === 0) return null;

  const body = entries.map(formatEntry).join('\n');
  const lineCount = body.split('\n').length;
  const byteCount = Buffer.byteLength(body, 'utf8');
  const overAnchor = lineCount > DIGEST_LINE_ANCHOR || byteCount > DIGEST_BYTE_ANCHOR;

  return overAnchor ? `${body}\n${CONSOLIDATE_HINT}` : body;
}
