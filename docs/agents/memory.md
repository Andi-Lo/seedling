# Agent memory

`.seed/memory/log.jsonl` is a per-project, append-only event log of lessons past sessions paid
for — a mistake, a dead-end, a repo gotcha, a working recipe — filtered to the ticket's `feature`
and surfaced automatically at `seed:start`. Off (`inactive`) by default; see
`.seed/scripts/lib/seed-memory-state.mjs` and `npm run seed:memory-state` for the four-state
lifecycle (`inactive`/`active`/`paused`/`local`) the feature is built on. The full design lives in
`.seed/issues/agent-memory/spec.md`; this page covers what's built so far — schema validation, the
secret guardrail, the leak-remediation runbook, the `/remember` write path, and the `seed:start`
digest — plus what's still ahead (`seed:memory-consolidate`).

## Schema

One JSON record per line. A closed, 6-value `type`:

- **Lesson types** — `mistake`, `dead-end`, `gotcha`, `recipe`
- **Control types** — `supersede` (corrects a prior entry), `tombstone` (retracts one)

Required on every record: `id` (`crypto.randomUUID()`), `ts` (ISO-8601 UTC, e.g.
`2026-08-27T12:00:00.000Z`), `type`, `content` (absent only on `tombstone`). Optional on lesson
records only: `feature` (the primary retrieval key), `tags`, `session`. Control records instead
carry `supersedes` (the target entry's `id`); `tombstone` may also carry `reason`. No `expiry`
field — obsolescence is handled by an explicit `tombstone`, never a guessed-at-write-time date.

A `supersede`/`tombstone`'s `supersedes` value is checked only for shape (a non-empty string), not
resolved against the file's other lines — the target may legitimately live on another branch that
hasn't merged here yet (see "Merging" below), so an unresolved reference is never an error.

## Guardrail

Scoped to **credential-shaped content only** — never business-internal sensitivity (customer
names, roadmap details, internal URLs). No scanner can classify meaning; that stays human judgment
at commit-time review, the same as it would for any other file in this repo. Four detectors:

- Fixed-shape provider tokens (AWS `AKIA…`, Anthropic `sk-ant-…`, OpenAI-style `sk-…`, GitHub
  `ghp_…`/`github_pat_…`, Slack `xox[baprs]-…`, Google `AIza…`)
- PEM private-key blocks (`-----BEGIN ... PRIVATE KEY-----`)
- JWTs (three base64url segments starting `eyJ`)
- A narrowed high-entropy-string check: a run of 32+ base64url-ish characters whose Shannon
  entropy exceeds 4.0 bits/char. Deliberately narrow to avoid false-positives: plain hex (a git
  SHA) tops out at exactly 4.0 bits/char so it never trips on entropy alone; UUIDs are excluded by
  shape regardless of field; the record's own `id` field is excluded from the scan outright (never
  included in the text the guardrail even looks at); `/`-separated file paths never form one long
  candidate token in the first place.

See `.seed/scripts/lib/seed-memory-validate.mjs` for the implementation — `scanForSecrets`,
`guardrailScanText`, and the full detector list, importable by both the `/remember` write path
(ticket #12) and the `Stop`-gate validator below, so there's exactly one guardrail to reason about.

On a hit, the line is invalid with a reason **naming which detector fired** — never the matched
text itself, so a validation error can be logged or printed without echoing the secret it caught.

### Escape hatch

For a confirmed false positive (never for a real secret):

- **Inline allow-pragma** — the literal string `memory-allow-secret` anywhere in the line (e.g.
  inside `content`) skips guardrail scanning for that line entirely.
- **Allowlist file** — `.seed/memory/allowlist.json`, `{"ids": ["<uuid>", ...]}`. Keyed by the
  target record's `id`, not by the matched text, so the allowlist file itself never has to hold a
  false-positive-shaped string. Missing, malformed, or oddly-shaped content is read as "nothing
  allowlisted" (never an error) — the same tolerant-parse convention
  `seed-memory-state.mjs`'s `parseStateFile` uses.

## Validation: `seed-validate-memory.mjs`

Wired into the `Stop` gate's `GATE_STEPS` (`.claude/hooks/lib/quality-gate-steps.mjs`), alongside
the existing `issue frontmatter` step — see `docs/agents/quality-gate-hooks.md`. No-ops (exit 0,
quiet) when `.seed/memory/log.jsonl` doesn't exist.

Validates **only the lines newly appended since the last commit**, not the whole file: it diffs
the working-tree content against `git show HEAD:.seed/memory/log.jsonl` as a multiset (line
counts, not positions), so a `union`-merge's scrambled ordering never produces a false "new" line.
This keeps a line that's already committed immune to a guardrail rule tightened after it landed —
a stricter detector added later shouldn't retroactively brick every future turn over content that
was already reviewed and merged. A repo with no commit yet, or a log that was never committed, has
no baseline to diff against, so every line counts as new in that case — equivalent to validating
the whole file.

Manually verify the CLI directly:

```bash
node .seed/scripts/seed-validate-memory.mjs   # no stdin needed — reads the log off disk directly
```

or `npm run seed:validate-memory`.

## Leak remediation

If a real credential ever lands in `log.jsonl` (bypassing both the `/remember` pre-write scan and
this gate — a manual edit, another tool), this is a break-glass runbook, not automated tooling:

1. **Rotate the credential immediately.** This is the actual fix; nothing below is a substitute
   for it, no matter how fast the line gets deleted.
2. **Sync to latest, delete the offending line, push immediately.** Sync first — a concurrent
   branch's nearby append, merged via `merge=union` (see below), can otherwise re-admit the exact
   line you just deleted if you deleted it against a stale base. Push right after deleting, before
   another branch's append has a chance to land in between.
3. **Grep the merged/pushed log for the deleted entry's `id`** to confirm the `union` merge driver
   didn't silently readmit it via an overlapping hunk:
   ```bash
   git pull && grep -F '"id":"<deleted-entry-id>"' .seed/memory/log.jsonl
   ```
   No output means it's gone. Any output means step 2 needs to run again against the newly synced
   state.
4. **Record a secret-free incident entry** — a `mistake` or `gotcha` line describing what leaked
   and how, with the credential itself never repeated anywhere in the new entry's `content`.

A full history rewrite (`git filter-repo`/BFG) is a separate ops runbook item — named here as the
next step if the credential also needs scrubbing from git history itself, but not something this
feature automates or ships tooling for. Rotation (step 1) is what actually neutralizes the leak;
history rewriting is cleanup on top of that, not a substitute for it.

## Writing: `/remember`

`skills/remember/SKILL.md` is the log's **single write path** — invoked ad hoc by an agent's own
judgment (never unattended, never on every ticket close regardless of whether anything's worth
keeping). It walks through the capture-worthiness test (costly, non-derivable, actionable,
recurring — wayfinder ticket `.seed/issues/agent-memory/issues/03-*.md`), routes a durable
repo-wide fact to `CONTEXT.md` or a hard decision to an ADR instead of memory, picks one of the
four lesson types or a `supersede`/`tombstone` control record, and writes the entry through the
backing script:

```bash
node .seed/scripts/seed-remember.mjs --file <path-to-entry.json>
# or: npm run seed:remember -- --file <path-to-entry.json>
```

The entry travels as a JSON file, never as command-line arguments — the same reason
`seed-close.mjs`'s `--note-file` exists: `npm run <script> -- <args>` mangles a multi-word value
and truncates silently at the first newline on Windows, and a real `content` field routinely has
both.

`seed-remember.mjs` is a thin shim around the same two pure modules this page already describes —
`seed-memory-state.mjs` for state resolution, `seed-memory-validate.mjs` for the guardrail and
schema checks — in the append order the spec settles ("Write path"): resolve state (refuse on
`paused`/`inactive`) → guardrail scan (runs even in `local`) → schema-shape check → append. It
generates `id` (`crypto.randomUUID()`) and `ts` (ISO-8601 UTC) itself; any `id`/`ts` in the input
file is ignored. A guardrail hit blocks the write before anything touches disk, same as the `Stop`
gate's check — the skill explains what fired and offers a redaction suggestion, never applies one
silently, and never bypasses the scan.

## Reading: the `seed:start` digest

`seed-start.mjs` prints a feature-filtered digest of prior lessons immediately after its
`pipeline:` line, every time a ticket is claimed — the feature's only automatic read surface (no
standalone query skill in this version). State-gated: nothing prints when the state is `inactive`
(the default), or when `.seed/memory/log.jsonl` doesn't exist yet. `paused` and `local` both still
read normally — `paused` only freezes _appends_, not reads.

The digest:

- Filters the log to lessons whose `feature` exactly matches the claimed ticket's feature slug
  (parsed from the ticket path the same way `seed-start.mjs`/`seed-tracker.mjs` already do). A
  lesson with no `feature` field at all is excluded from every feature's digest — `feature` is the
  schema's primary retrieval key, and a feature-less entry has no key to match against.
- Applies live `supersede`/`tombstone` control records: a superseded lesson surfaces only in its
  corrected (superseding) form, following a chain of corrections to its end; a tombstoned lesson
  (directly, or via a chain that ends in a tombstone) doesn't surface at all. A control whose
  target isn't present in this log (e.g. it lives on a branch that hasn't merged here yet) is
  simply inert, never an error.
- Collapses duplicate lines by `id` and sorts newest-first by `ts` — file order is never trusted,
  since the `union` merge driver below produces no ordering guarantee.
- Tolerates malformed lines by skipping them rather than throwing; the `Stop` gate above is what
  polices validity on write, so the read path only has to survive a line that got past it some
  other way.
- Prints a one-line hint to run `seed:memory-consolidate` once the rendered digest crosses the
  same rough ~200-line/~25KB anchor `consolidate-memory` uses elsewhere in this repo — a sane
  trigger point, not a hard requirement. `seed:memory-consolidate` is named here but not designed
  or built yet (see "What's not built yet" below).

See `.seed/scripts/lib/seed-memory-digest.mjs` for the implementation (`buildDigest`,
`formatDigest`) — a pure module, mirroring the guardrail/state-transition modules above, with
`seed-start.mjs`'s call staying a thin I/O shim around it.

## Merging

`.gitattributes` sets `.seed/memory/*.jsonl merge=union` — git's own built-in merge driver (no
custom driver registration needed), which resolves a conflicting hunk by keeping lines from both
sides rather than leaving conflict markers. Two branches both appending is the common case for an
append-only log, not the exception, so every reader here (schema/guardrail validation above, and
the `seed:start` digest above) treats file order as untrustworthy by construction.

## What's not built yet

- **`seed:memory-consolidate`** — named in the spec, not designed or built yet. Log
  rotation/checkpointing and promotion of recurring lessons into `CONTEXT.md`/ADRs are out of
  scope for this version too.
