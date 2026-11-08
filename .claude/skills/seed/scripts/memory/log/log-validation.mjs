/* eslint-disable */
// Pure schema-and-secret-guardrail validation for the agent-memory log (`.seed/memory/log.jsonl`)
// — one JSONL record per line. `seed-validate-memory.mjs` is the thin CLI shim that reads the
// log (and the allowlist) off disk and calls `validateLine`/`validateLog`; the `/remember` write
// path (ticket #12) imports the same functions so both the early pre-write stop and the
// authoritative `Stop`-gate rail share one guardrail, never two independently-drifting copies.
// See .seed/issues/agent-memory/spec.md's "Schema & taxonomy" and "Guardrail & validation".

// --- Schema -----------------------------------------------------------------------------------

export const LESSON_TYPES = ['mistake', 'dead-end', 'gotcha', 'recipe'];
export const CONTROL_TYPES = ['supersede', 'tombstone'];
export const RECORD_TYPES = [...LESSON_TYPES, ...CONTROL_TYPES];

// The reserved `feature` value marking a lesson as repo-global — one whose truth belongs to the
// repository rather than one feature. Cannot collide with a real feature slug: `*` is not a
// legal directory name, so no `.seed/issues/<slug>/` can ever be named it. The bar for using it
// lives in `/seed remember`'s "Which feature?" (`reference/remember.md`), not here — the schema
// only enforces that a lesson names something. See CONTEXT.md's "Repo-global lesson".
export const GLOBAL_FEATURE = '*';

// Lesson-only fields — not valid on a control record (`supersede`/`tombstone`), which
// instead carries `supersedes` (both control types) and `reason` (`tombstone` only).
const LESSON_ONLY_FIELDS = ['feature', 'tags', 'session'];

// ISO-8601, UTC only (trailing `Z`) — the spec's `ts` requirement. Accepts an optional
// fractional-seconds component (`Date#toISOString()`'s own shape) but nothing offset-based
// (`+02:00`), since "UTC" is the settled requirement, not "any valid ISO-8601 instant".
const ISO_8601_UTC = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/;

// An agent reads a lesson whole each time it is shown, so an essay-length lesson taxes every
// reading. Tombstones are exempt: no reader shows their text.
export const MAX_CONTENT_LENGTH = 400;

// A lesson's content names the moment, the step, its evidence, and the cost it prevents, as four
// labels in this order: `When: … Do: … Check: … Because: …`. `/seed remember` step 3 holds the
// writing rules; this list is what the write path and the gate enforce.
export const LESSON_LABELS = ['When', 'Do', 'Check', 'Because'];

// A label counts only where a word starts, so "Undo:" never reads as "Do:".
function labelIndex(content, label, from) {
  const pattern = new RegExp(`(?<![A-Za-z])${label}:`, 'g');
  pattern.lastIndex = from;
  return pattern.exec(content)?.index ?? -1;
}

// Returns the first of LESSON_LABELS that `content` lacks, in order and followed by text, or
// `null` when the content has the shape.
export function missingLessonLabel(content) {
  let from = 0;
  for (const [index, label] of LESSON_LABELS.entries()) {
    const at = labelIndex(content, label, from);
    if (at === -1) return label;
    const textStart = at + label.length + 1;
    const next = LESSON_LABELS[index + 1];
    const end = next === undefined ? -1 : labelIndex(content, next, textStart);
    const text = content.slice(textStart, end === -1 ? content.length : end);
    if (text.trim() === '') return label;
    from = textStart;
  }
  return null;
}

function isNonEmptyString(value) {
  return typeof value === 'string' && value.trim() !== '';
}

// Validates one already-parsed record against the closed schema. Returns `{ valid: true }` or
// `{ valid: false, reason }` — never throws. Independent of every other line in the log: a
// `supersede`/`tombstone`'s `supersedes` value is checked only for *shape* (a non-empty string),
// never resolved against the file's other lines, since the target may legitimately live on
// another branch (a `union` merge hasn't landed it here yet) — see spec "Validation is per line".
// `writeRules` holds the record to the rules that bind a line as it is written, the content cap
// and the lesson shape; the gate turns it off when no committed baseline tells new lines from old.
export function validateRecordSchema(record, { writeRules = true } = {}) {
  if (record === null || typeof record !== 'object' || Array.isArray(record)) {
    return { valid: false, reason: 'record must be a JSON object' };
  }

  if (!isNonEmptyString(record.id)) {
    return { valid: false, reason: 'missing or empty required field "id"' };
  }
  if (!isNonEmptyString(record.ts) || !ISO_8601_UTC.test(record.ts)) {
    return {
      valid: false,
      reason:
        'missing or invalid required field "ts" — must be ISO-8601 UTC (e.g. ' +
        '"2026-08-27T12:00:00.000Z")',
    };
  }
  if (!RECORD_TYPES.includes(record.type)) {
    return {
      valid: false,
      reason: `invalid "type" ${JSON.stringify(record.type)} — must be one of: ${RECORD_TYPES.join(', ')}`,
    };
  }

  const isTombstone = record.type === 'tombstone';
  const isControl = CONTROL_TYPES.includes(record.type);

  if (!isTombstone && !isNonEmptyString(record.content)) {
    return {
      valid: false,
      reason: 'missing required field "content" (required on every type except "tombstone")',
    };
  }
  if (record.content !== undefined && typeof record.content !== 'string') {
    return { valid: false, reason: '"content" must be a string when present' };
  }
  if (writeRules && !isTombstone && record.content.length > MAX_CONTENT_LENGTH) {
    return {
      valid: false,
      reason:
        `"content" is ${record.content.length} characters, over the limit of ` +
        `${MAX_CONTENT_LENGTH} — see /seed remember step 3 for how to cut it`,
    };
  }
  const missingLabel = writeRules && !isTombstone ? missingLessonLabel(record.content) : null;
  if (missingLabel) {
    return {
      valid: false,
      reason:
        `"content" needs the ${LESSON_LABELS.join(' / ')} shape: "${missingLabel}:" is missing ` +
        'or has no text after it — see /seed remember step 3',
    };
  }

  if (isControl && !isNonEmptyString(record.supersedes)) {
    return {
      valid: false,
      reason: `control record of type "${record.type}" requires "supersedes" (the target entry's id)`,
    };
  }
  if (!isControl && record.supersedes !== undefined) {
    return {
      valid: false,
      reason: '"supersedes" is only valid on "supersede"/"tombstone" records',
    };
  }

  if (record.reason !== undefined && typeof record.reason !== 'string') {
    return { valid: false, reason: '"reason" must be a string when present' };
  }
  if (record.reason !== undefined && record.type !== 'tombstone') {
    return { valid: false, reason: '"reason" is only valid on "tombstone" records' };
  }

  // An empty array is valid: on a supersede it clears the trigger the original carried.
  if (record.paths !== undefined) {
    if (isTombstone) {
      return { valid: false, reason: '"paths" is not valid on a "tombstone" record' };
    }
    if (!Array.isArray(record.paths) || !record.paths.every(isNonEmptyString)) {
      return {
        valid: false,
        reason: '"paths" must be an array of non-empty repository-relative globs when present',
      };
    }
  }

  if (isControl) {
    const stray = LESSON_ONLY_FIELDS.find((field) => record[field] !== undefined);
    if (stray) {
      return {
        valid: false,
        reason: `"${stray}" is a lesson-only field, not valid on a "${record.type}" control record`,
      };
    }
  } else {
    if (!isNonEmptyString(record.feature)) {
      return {
        valid: false,
        reason:
          'missing or empty required field "feature" — name the feature the lesson came from, or ' +
          `"${GLOBAL_FEATURE}" for a repo-global lesson`,
      };
    }
    if (
      record.tags !== undefined &&
      !(Array.isArray(record.tags) && record.tags.every((tag) => typeof tag === 'string'))
    ) {
      return { valid: false, reason: '"tags" must be an array of strings when present' };
    }
    if (record.session !== undefined && typeof record.session !== 'string') {
      return { valid: false, reason: '"session" must be a string when present' };
    }
  }

  return { valid: true };
}

// --- Guardrail ----------------------------------------------------------------------------------
//
// Scoped to credential-shaped content only (provider tokens, PEM blocks, JWTs, high-entropy
// strings) — business-internal sensitivity is left to human review, since no scanner can classify
// meaning (see spec "Out of Scope"). Two escape hatches for a false positive: the inline pragma
// `memory-allow-secret` (per-line, visible in content), or listing the record's `id` in
// `.seed/memory/allowlist.json` — the latter needed since the log is append-only.
export const ALLOW_PRAGMA = 'memory-allow-secret';
export const ALLOWLIST_PATH = '.seed/memory/allowlist.json';
export const EMPTY_ALLOWLIST = { ids: [] };

// Tolerant the same way `seed-memory-state.mjs`'s `parseStateFile` is: a missing, malformed, or
// oddly-shaped allowlist file is read as "nothing allowlisted" rather than an error, since the
// allowlist's whole job is to loosen a block, never to cause one.
export function parseAllowlist(content) {
  try {
    const parsed = JSON.parse(content);
    if (parsed && Array.isArray(parsed.ids)) {
      return { ids: parsed.ids.filter((id) => typeof id === 'string') };
    }
  } catch {
    // an unparseable allowlist fails closed — no exemptions granted, never a crash on the gate
  }
  return { ids: [] };
}

// A UUID (any version/variant) is never itself credential-shaped — excluded from the high-entropy
// check regardless of which field it came from, not only the record's own `id` (a `supersedes`
// value is a UUID too). The record's `id` field is additionally never included in the scanned
// text at all (see `guardrailScanText`), which is the belt to this braces.
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Candidate high-entropy tokens: a contiguous run of base64url-ish characters, at least 32 long.
// Deliberately excludes `/` and whitespace/JSON punctuation (quotes, colons, braces, commas) —
// the former keeps an ordinary Unix-style file path (many `/`-separated segments) from ever
// forming one long candidate token in the first place; the latter is what splits the scanned JSON
// text into candidates at all.
const ENTROPY_CANDIDATE_PATTERN = /[A-Za-z0-9+=_-]{32,}/g;
const MIN_ENTROPY_LENGTH = 32;
// Plain lowercase hex (a git SHA, a UUID's digits) tops out at exactly 4.0 bits/char for a uniform
// distribution — this threshold has to sit strictly above that so a hex-shaped identifier never
// trips it on entropy alone, independent of the explicit UUID exclusion above.
const ENTROPY_THRESHOLD = 4.0;

function shannonEntropy(text) {
  const counts = new Map();
  for (const ch of text) counts.set(ch, (counts.get(ch) ?? 0) + 1);
  let entropy = 0;
  for (const count of counts.values()) {
    const p = count / text.length;
    entropy -= p * Math.log2(p);
  }
  return entropy;
}

function hasHighEntropyToken(text) {
  const candidates = text.match(ENTROPY_CANDIDATE_PATTERN) ?? [];
  return candidates.some((token) => {
    if (token.length < MIN_ENTROPY_LENGTH) return false;
    if (UUID_PATTERN.test(token)) return false;
    return shannonEntropy(token) > ENTROPY_THRESHOLD;
  });
}

// Ordered so a more specific fixed-shape pattern is named before a broader one that could also
// match it (e.g. an Anthropic `sk-ant-...` key would also satisfy the generic OpenAI-style `sk-`
// shape) — the reported detector name is whichever is listed first.
const SECRET_DETECTORS = [
  { name: 'PEM private key block', test: (t) => /-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----/.test(t) },
  {
    name: 'JWT',
    test: (t) => /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/.test(t),
  },
  { name: 'AWS access key ID', test: (t) => /\bAKIA[0-9A-Z]{16}\b/.test(t) },
  { name: 'Anthropic API key', test: (t) => /\bsk-ant-[A-Za-z0-9_-]{20,}\b/.test(t) },
  { name: 'OpenAI-style API key', test: (t) => /\bsk-[A-Za-z0-9]{20,}\b/.test(t) },
  { name: 'GitHub personal access token', test: (t) => /\bghp_[A-Za-z0-9]{36,}\b/.test(t) },
  { name: 'GitHub fine-grained token', test: (t) => /\bgithub_pat_[A-Za-z0-9_]{20,}\b/.test(t) },
  { name: 'Slack token', test: (t) => /\bxox[baprs]-[A-Za-z0-9-]{10,}\b/.test(t) },
  { name: 'Google API key', test: (t) => /\bAIza[0-9A-Za-z_-]{35}\b/.test(t) },
  { name: 'high-entropy string', test: (t) => hasHighEntropyToken(t) },
];

// Runs every detector in order and reports only the first, named hit — never the matched text
// itself, so a validation error can be logged/printed without echoing the secret it flagged.
export function scanForSecrets(text) {
  for (const detector of SECRET_DETECTORS) {
    if (detector.test(text)) return { hit: true, detector: detector.name };
  }
  return { hit: false };
}

// The text the guardrail actually scans for a given record: every field except `id` — a UUID by
// construction, and explicitly never allowed to trip the guardrail per spec. `JSON.stringify`
// (rather than concatenating fields by hand) means a new optional field added later is covered
// automatically, with no separate list of "fields to scan" to keep in sync.
export function guardrailScanText(record) {
  const rest = { ...record };
  delete rest.id;
  return JSON.stringify(rest);
}

// --- Per-line / whole-log validation -------------------------------------------------------------

// Validates one raw JSONL line: malformed JSON, then schema, then the guardrail (skipped when the
// allow-pragma is present in the raw line, or the record's `id` is in `allowlist`). Never throws.
export function validateLine(line, { allowlist = EMPTY_ALLOWLIST, writeRules = true } = {}) {
  const trimmed = line.trim();
  if (trimmed === '') return { valid: true };

  let record;
  try {
    record = JSON.parse(trimmed);
  } catch {
    return { valid: false, reason: 'malformed JSON line' };
  }

  const schemaResult = validateRecordSchema(record, { writeRules });
  if (!schemaResult.valid) return schemaResult;

  const pragmaPresent = trimmed.includes(ALLOW_PRAGMA);
  const allowlisted = typeof record.id === 'string' && allowlist.ids.includes(record.id);
  if (!pragmaPresent && !allowlisted) {
    const scanResult = scanForSecrets(guardrailScanText(record));
    if (scanResult.hit) {
      return {
        valid: false,
        reason:
          `credential-shaped content blocked by the guardrail (${scanResult.detector} detector) — ` +
          `if this is a confirmed false positive, add "${ALLOW_PRAGMA}" to the entry's content or ` +
          `list its "id" in ${ALLOWLIST_PATH}`,
      };
    }
  }

  return { valid: true };
}

// Validates a whole log — a full file's content (string, split on newlines) or an already-split
// array of lines. Blank lines are skipped (not counted). Each line is validated independently of
// every other, so a `union`-scrambled line order never changes the result. `1-based` `line`
// numbers in each result are positions within the input given, not necessarily the file's own
// line numbers — the CLI shim (validating only newly appended lines, not the whole file) relies on
// this to report sensible positions for the subset it passes in.
export function validateLog(input, { allowlist = EMPTY_ALLOWLIST, writeRules = true } = {}) {
  const lines = Array.isArray(input) ? input : input.split('\n');

  const results = [];
  lines.forEach((line, index) => {
    if (line.trim() === '') return;
    results.push({ line: index + 1, ...validateLine(line, { allowlist, writeRules }) });
  });

  const invalid = results.filter((result) => !result.valid);
  return { valid: invalid.length === 0, lineCount: results.length, results, invalid };
}
