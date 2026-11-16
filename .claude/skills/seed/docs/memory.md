# Agent memory

`.seed/memory/log.jsonl` is a per-project, append-only event log of lessons past sessions paid
for — a mistake, a dead-end, a repo gotcha, a working recipe. Every session starts with the
Lesson catalog, one line per live lesson, and `seed.mjs lesson <id8>` prints one in full. The
feature ships off
(`inactive`); `seed.mjs memory-state` drives the four-state lifecycle
(`inactive`/`active`/`paused`/`local`). "Ships off" is enforced at build time rather than
assumed: `.seed/memory/state.json` is a manifest **stub**, so a consumer receives `inactive`
no matter what state seedling's own tree is in, and the log itself never ships at all. Your own
choice survives upgrades — `dist-apply` sees a marker you have changed as locally edited and
leaves it alone. The full design lives in
`.seed/issues/agent-memory/spec.md`; this page covers the schema, the secret
guardrail, validation, the `/seed remember` write path, the Lesson catalog, the `seed.mjs lessons` count, and the
leak-remediation runbook.

## Schema

One JSON record per line. A closed, 6-value `type`:

- **Lesson types** — `mistake`, `dead-end`, `gotcha`, `recipe`
- **Control types** — `supersede` (corrects a prior entry), `tombstone` (retracts one)

Required on every record: `id` (`crypto.randomUUID()`), `ts` (ISO-8601 UTC, e.g.
`2026-08-27T12:00:00.000Z`), `type`, `content` (absent only on `tombstone`, and capped at
`MAX_CONTENT_LENGTH` on every other type; `/seed remember` step 3 says how to fit it).
A lesson's or a `supersede`'s `content` takes the lesson shape: the labels `When:`, `Do:`,
`Check:`, and `Because:`, in that order, each followed by text (`LESSON_LABELS` and
`missingLessonLabel` in `log-validation.mjs`). `/seed remember` step 3 holds the writing rules. Required on lesson
records: `feature` (where the lesson came from). Optional on lesson records: `tags`, `session`.
Optional on lesson and `supersede` records, refused on `tombstone`: `paths`, an array of non-empty
repository-relative globs (`*` and `?` stop at a slash, `**` crosses them) naming the files the
lesson is about. A lesson's live `paths` come from the newest record on its supersede chain that
sets the field: a supersede without `paths` keeps the original's, and `[]` clears them.
Control records carry none of those three — they take `supersedes` (the target entry's `id`)
instead, and `tombstone` may also carry `reason`. No `expiry` field — obsolescence is handled by
an explicit `tombstone`, never a guessed-at-write-time date.

`feature` is provenance: it names the feature that found the lesson, and `seed.mjs lessons
<feature>` filters on it. The catalog lists every lesson to every session, whatever its feature.
The reserved value `"*"` means **repo-global** — a
lesson whose truth belongs to the repository rather than one feature. It can't collide with a
real slug, since `*` is not a legal directory name. The bar for using it lives in
`/seed remember` (`reference/remember.md`) ("Which feature?"), not in the schema: _would this still be true in a
repo that never had this feature?_

A `supersede`/`tombstone`'s `supersedes` value is checked only for shape (a non-empty string), not
resolved against the file's other lines — the target may legitimately live on another branch that
hasn't merged here yet (see "Merging" below), so an unresolved reference is never an error.

## Guardrail

Scoped to **credential-shaped content only** — never business-internal sensitivity (customer
names, roadmap details, internal URLs). No scanner can classify meaning; that stays human judgment
at commit-time review, the same as it would for any other file in this repo. Four detectors:

- Fixed-shape provider tokens (AWS, Anthropic, OpenAI-style, GitHub, Slack, Google — the exact
  prefixes live in the module below)
- PEM private-key blocks (`-----BEGIN ... PRIVATE KEY-----`)
- JWTs (three base64url segments starting `eyJ`)
- A narrowed high-entropy-string check: a run of 32+ base64url-ish characters whose Shannon
  entropy exceeds 4.0 bits/char. Deliberately narrow to avoid false-positives: plain hex (a git
  SHA) tops out at exactly 4.0 bits/char so it never trips on entropy alone; UUIDs are excluded by
  shape regardless of field; the record's own `id` field is excluded from the scanned text; and
  `/`-separated file paths never form one long candidate token in the first place.

See `.claude/skills/seed/scripts/memory/log/log-validation.mjs` for the implementation — `scanForSecrets`,
`guardrailScanText`, and the full detector list, importable by both the `/seed remember` write path
and the `Stop`-gate validator below, so there's exactly one guardrail to reason about.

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
  `seed.mjs memory-state`'s `parseStateFile` uses.

## Validation: `seed.mjs validate-memory`

One of the `Stop` gate's built-in checks — see
`.claude/skills/seed/docs/quality-gate-hooks.md`. No-ops (exit 0, quiet) when `.seed/memory/log.jsonl` doesn't
exist.

Validates **only the lines newly appended since the last commit**, not the whole file: it diffs
the working-tree content against `git show HEAD:.seed/memory/log.jsonl` as a multiset (line
counts, not positions), so a `union`-merge's scrambled ordering never produces a false "new" line.
This keeps a committed line immune to a detector tightened after it landed — content that was
already reviewed and merged can't start failing every future turn. A repo with no commit yet, or a log that was never committed, has
no baseline to diff against, so every line counts as new in that case — equivalent to validating
the whole file. Without a baseline the gate skips the content cap and the lesson shape: both bind
a line as it is written, and the gate cannot tell a new line from one written before either rule
existed.

Run the validator by hand with:

```bash
seed.mjs validate-memory   # reads the log off disk — no stdin needed
```

## Leak remediation

If a real credential ever lands in `log.jsonl` (bypassing both the `/seed remember` pre-write scan and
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

A full history rewrite (`git filter-repo`/BFG) is a separate ops runbook item, for when the
credential also needs scrubbing from git history itself; this feature ships no tooling for it.

## Writing: `/seed remember`

`/seed remember` (`reference/remember.md`) is the log's **single write path** — invoked by an agent's own
judgment when a lesson seems worth keeping, never unattended and never as a routine step of every
close. The skill owns the judgment side: the capture-worthiness test, routing to
`CONTEXT.md`/ADR when the fact belongs there instead, and choosing the entry's type.

**In a Batch**, the agent records **Trackbacks** as facts while it works, in an Issue's
`## Trackbacks` section or a fix commit's `Trackbacks:` line. The **Lesson sweep** judges them
once, after the review, and routes each lesson to the log (when `active` or `local`), `CONTEXT.md`
or an ADR, or a suggested Issue ([implement](../reference/implement.md#the-lesson-sweep)).

**Outside a Batch**, `/seed fix` asks itself. After a verified fix it asks the full four-part
test; at a guardrail stop, which already proves the cost, it asks only whether the trace is
non-derivable and could recur, and offers only `dead-end` and `gotcha`.

All of this is Skill text, not enforcement: `seed.mjs remember` never knows what prompted a call.

The backing script enforces the rest regardless of caller:

```bash
seed.mjs remember --file <path-to-entry.json>
```

- Append order: resolve state (refuse on `paused`/`inactive`) → guardrail scan (runs even in
  `local`) → schema-shape check → append. A guardrail hit blocks the write before anything
  touches disk.
- A lesson or `supersede` without the lesson shape is refused, naming the first missing label.
- The entry travels as a JSON file (`--file`), never as command-line arguments — the same
  Windows newline-truncation trap `seed.mjs close`'s `--note-file` exists for.
- `id` and `ts` are script-generated; any `id`/`ts` in the input file is ignored.

## Reading: the Lesson catalog

The `SessionStart` hook hands the agent the **Lesson catalog** before its first prompt, on every
source — a fresh start, a resume, `/clear`, and compaction, which drops the earlier copy. It goes
into the agent's context, so no pipe on a command's output can cut it. A subagent gets none.

```bash
seed.mjs lesson          # the catalog
seed.mjs lesson <id8>    # one lesson in full: label, feature, content
```

`seed.mjs lesson` is the text path for a Host without hooks; `/seed implement` tells the agent to
run it when no catalog arrived. `seed.mjs start` prints one `memory:` line with the lesson count
and this command, never the lessons. Every reader checks the state first: with memory `inactive`
(the default) the hook adds nothing, `start` prints no memory line, and `seed.mjs lesson` prints
one line saying memory is off. `paused` and `local` read normally — `paused` only freezes
_appends_.

The catalog:

- Lists every live lesson, whatever its feature or the claimed Issue, newest first.
- Prints each as `- [<type> <id8>] <When>`, with `repo-global` before the type for a `"*"` lesson.
  `<id8>` is the first 8 characters of the live record's `id`: the short id an agent cites in an
  applied line, and the one `seed.mjs lesson` takes — any id on the lesson's supersede chain
  resolves to the live lesson; a tombstoned one prints that it was retracted, with its reason.
- Marks a lesson `stale` after its label when it has `paths` and none of them matches a file in
  `git ls-files`: the files it warns about are gone, which makes it a tombstone candidate. A lesson
  without `paths` is never stale. `seed.mjs lesson <id8>` and `seed.mjs lessons` mark it too, and
  the full lesson prints its `paths`.
- Cuts the When at 150 characters on a word boundary. A lesson written before the When / Do /
  Check / Because shape shows the opening of its content instead.
- Stays under 9,000 characters in the hook: past that, the oldest lines give way to one line
  counting the rest. Claude Code cuts one injected string at 10,000.

Underneath, every reader resolves the log the same way:

- Reads a lesson with no `feature` field at all as repo-global too, on the same footing as `"*"`.
  The write path refuses those (see "Schema" above), so they can only be legacy entries,
  hand-edits, or another tool's writes. The asymmetry is
  deliberate: refusing on write is a loud error while the author is present to fix it, whereas
  refusing on read is silence months later with nobody watching. An entry the write path ever
  accepted stays reachable.
- Applies live `supersede`/`tombstone` control records: a superseded lesson surfaces only in its
  corrected (superseding) form, following a chain of corrections to its end; a tombstoned lesson
  (directly, or via a chain that ends in a tombstone) doesn't surface at all. Two controls on one
  target are a fork, and each branch ends on its own (see "Merging" below). A control whose
  target isn't present in this log is inert, never an error (see "Schema" above for why an
  unresolved target is legal).
- Collapses duplicate lines by `id` and sorts newest-first by `ts` — file order is never trusted,
  since the `union` merge driver below produces no ordering guarantee.
- Tolerates malformed lines by skipping them rather than throwing; the `Stop` gate above is what
  polices validity on write, so the read path only has to survive a line that got past it some
  other way.
  See `.claude/skills/seed/scripts/memory/digest.mjs` (`liveLessons`, `findLesson`) and
  `memory/recall/` — the catalog, the Path trigger, and the Shown-lesson record — for the
  implementation.

## Path triggers

When the agent is about to `Read`, `Write`, `Edit`, or `MultiEdit` a file, the `PreToolUse` hook
matches its repository-relative path against the `paths` of every live lesson, whatever the
feature or the claimed Issue, and hands over each match in full through `additionalContext`: the
lesson's label, its content, the two verdict lines, and that a lesson which does not fit the work
needs neither. The tool call proceeds unchanged. A file
outside the repository, or under `.seed/memory/`, triggers nothing, and the hook tests the tool
name before the memory state, so other tool calls never touch memory.

- **Once per agent.** A lesson reaches each agent of a session once. A subagent gets a lesson its
  parent already saw, since it starts with an empty context. A `SessionStart` with source
  `compact` or `clear` re-arms the main agent's lessons, since its context is gone.
- **Idempotent.** The same tool event delivered twice — the same `tool_use_id` — gets the same
  answer and writes nothing new. A Host whose payloads carry no `tool_use_id` gets each lesson once.
- **Within budget.** The hook renders matches in catalog order while each leaves room, within
  9,000 characters, for one line naming the rest by short id for `seed.mjs lesson`. A call another
  hook denies hands over and records nothing.

## The Shown-lesson record

`.seed/.local/recall.json` records every lesson shown in full — by a Path trigger or by `seed.mjs
lesson <id8>` — with its id, the time, the session, the agent (`null` for the main agent), the
ticket bound to the session at that moment (`null` until the session claims one), how it arrived (`path` with
the matched file, or `lesson`), and the tool event's id. Every write prunes showings older than
14 days. The file is machine-local; with memory `inactive` nothing reads or writes it.

`seed.mjs close` turns the record into a committed one: the commit that carries the ticket file
gets a `Lessons-shown: <id8> <id8> …` trailer beside `Ticket:`, naming every lesson shown while
that ticket was bound, in any session. `seed.mjs start` binds the claiming session's showings that
have no ticket to the ticket it claims, so a lesson read while preparing the work counts toward the
first ticket claimed after it, and toward no later one. A showing a compaction or a clear rearmed
has left the context, so it stays unbound. Lessons shown after a session's last claim
— a Batch-review fix, a session that never claims — reach no trailer. Close also prints the Shown lessons whose Issue carries
neither verdict line, then commits anyway, and after the commit points each `wrong` one at
`/seed remember`. With memory `inactive`, close ignores the record.

## Counting use: `seed.mjs lessons`

A Shown lesson gets one of two verdicts, in the Issue's Built section or a Batch-review fix
commit's body (`/seed implement` step 5, `/seed fix` step 6):

- `Lesson <id8> applied: <the evidence its Check names>` — it changed what the agent did.
- `Lesson <id8> wrong: <why>` — its content was false for work it fits: its step failed, or its
  claim no longer holds. The Lesson sweep sharpens or retracts it.

A Shown lesson that did not fit the work, a misfire, gets no line. A `wrong` line would send a
correct lesson to be rewritten; the shown count already exposes a misfire.

`seed.mjs lessons` counts both lines and the `Lessons-shown:` trailers:

```bash
seed.mjs lessons [<feature>]   # one feature's lessons and the repo-global ones; every scope without an argument
```

It prints how many live lessons are in scope, how many were never applied, and how many were
never shown, then one line per lesson: its type and short id, its applied count and the date of
the latest, how often it was shown and found wrong, and its content. A lesson shown often and never
applied calls for a narrower `paths` or a sharper When; one never shown calls for a better `paths`.
Never-applied lessons come first, oldest first — the candidates for a tombstone. A line citing any
id on a lesson's supersede chain counts toward the record that now holds it. The command reads the
log, the Issues under `.seed/issues/`, and the commit bodies; it writes nothing. With memory
`inactive` it prints one line saying so. The counting lives in
`.claude/skills/seed/scripts/memory/applied.mjs`.

`seed.mjs lessons --candidates [<feature>]` prints the same lessons as **candidates** for
an improvement cycle: one JSON record per line, with the short `id`, `type`, `feature`, `repoGlobal`,
`paths`, `applied`, `lastApplied`, `shown`, `wrong`, `lastWrong`, `chain` (the number of records on
its supersede chain), and `content`. The order is the `wrong` count, then the applied count, then
the latest dated verdict, so a lesson with neither comes last; no lesson is left out for lack of
evidence, and the chain length never orders. A file of these records is a candidates file. It
reads and writes what `seed.mjs lessons` does, and prints the same one line with memory
`inactive`. The ranking lives in `.claude/skills/seed/scripts/memory/candidates.mjs`.

## Merging

`.gitattributes` sets `.seed/memory/*.jsonl merge=union` — git's own built-in merge driver (no
custom driver registration needed), which resolves a conflicting hunk by keeping lines from both
sides rather than leaving conflict markers. Two branches both appending is the common case for an
append-only log, so every reader here (schema/guardrail validation above, and the catalog above)
treats file order as untrustworthy by construction.

Two branches that each sharpen the same lesson leave two `supersede` records with one target: a
fork. Each branch stays a live lesson, so neither sharpening is lost, and a tombstone retracts only
its own branch. `seed.mjs lessons` marks each branch `forked with <id8>`, `seed.mjs lesson` with an
id the branches share names both, and a line citing a shared id counts toward each. The Lesson
sweep ends the fork with one supersede holding both sharpenings and one tombstone for the other.

## Limits

- **No checkpoint or rotation** — no command shrinks the log file itself. A stale lesson leaves the
  catalog through a `supersede` or `tombstone` written by `/seed remember`, and `seed.mjs lessons`
  shows which lessons were never applied. See `docs/adr/0005-agent-memory-is-self-contained.md`.
