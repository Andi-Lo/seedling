# Agent memory

`.seed/memory/log.jsonl` is a per-project, append-only event log of lessons past sessions paid
for: a mistake, a dead-end, a repo gotcha, a working recipe. `seed.mjs memory-state` drives the
four states `inactive`/`active`/`paused`/`local`. The feature ships `inactive`: the build ships
`.seed/memory/state.json` as a manifest **stub** and never ships the log, so a consumer always receives `inactive`, whatever seedling's own state. `dist-apply` treats a
changed marker as locally edited and leaves it alone. The design lives in
`.seed/issues/agent-memory/spec.md`.

## Schema

One JSON record per line. A closed, 6-value `type`:

- **Lesson types**: `mistake`, `dead-end`, `gotcha`, `recipe`
- **Control types**: `supersede` (corrects a prior entry), `tombstone` (retracts one)

Every record requires `id` (`crypto.randomUUID()`), `ts` (ISO-8601 UTC, e.g.
`2026-08-27T12:00:00.000Z`), `type`, and `content`. A `tombstone` has no `content`; every other
type caps it at `MAX_CONTENT_LENGTH`, and `/seed remember` step 3 says how to fit it. A lesson's or
a `supersede`'s `content` carries the labels `When:`, `Do:`, `Check:`, and `Because:`, in that
order, each followed by text (`LESSON_LABELS` and `missingLessonLabel` in `log-validation.mjs`).

- Lesson records require `feature` and may carry `tags` and `session`.
- Lesson and `supersede` records may carry `paths`, an array of non-empty repository-relative globs
  (`*` and `?` stop at a slash, `**` crosses them) naming the files the lesson is about. A
  `tombstone` refuses `paths`. A lesson's live `paths` come from the newest record on its supersede
  chain that sets the field: a supersede without `paths` keeps the original's, and `[]` clears them.
- Control records carry no `feature`, `tags`, or `session`; they take `supersedes` (the target's
  `id`), and a `tombstone` may also carry `reason`.
- No record has an `expiry`; a `tombstone` retires a lesson.

`feature` names the feature that found the lesson; `seed.mjs lessons <feature>` filters on it. The
reserved value `"*"` means **repo-global**: true of the repository rather than one feature. The bar
for it lives in `/seed remember` ("Which feature?").

The validator checks `supersedes` only for shape (a non-empty string). Its target may live on an
unmerged branch, so an unresolved reference is never an error.

## Guardrail

The guardrail catches **credential-shaped content only**; business sensitivity stays a matter for
commit-time review. Four detectors:

- Fixed-shape provider tokens (AWS, Anthropic, OpenAI-style, GitHub, Slack, Google)
- PEM private-key blocks (`-----BEGIN ... PRIVATE KEY-----`)
- JWTs (three base64url segments starting `eyJ`)
- A run of 32+ base64url-ish characters whose Shannon entropy exceeds 4.0 bits/char. Plain hex
  tops out at 4.0, UUIDs are excluded by shape, the record's `id` is not scanned, and `/`-separated
  paths never form one token.

`scanForSecrets` and `guardrailScanText` in
`.claude/skills/seed/scripts/memory/log/log-validation.mjs` serve both the write path and the
`Stop` gate. A hit makes the line invalid with a reason **naming the detector**, never the matched
text.

### Escape hatch

For a confirmed false positive, never a real secret:

- **Inline allow-pragma**: the literal `memory-allow-secret` anywhere in the line skips scanning
  for that line.
- **Allowlist file**: `.seed/memory/allowlist.json`, `{"ids": ["<uuid>", ...]}`, keyed by the
  record's `id`. A missing, malformed, or oddly shaped file allowlists nothing and raises no error.

## Validation: `seed.mjs validate-memory`

One of the `Stop` gate's built-in checks (`.claude/skills/seed/docs/quality-gate-hooks.md`). It
exits 0 quietly when `.seed/memory/log.jsonl` does not exist.

It validates **only lines new since the last commit**: it diffs the working tree against
`git show HEAD:.seed/memory/log.jsonl` as a multiset of lines, so a `union` merge's reordering
yields no false new line and a tightened detector never fails a committed line. With no commit or
no committed log, every line counts as new, and the gate skips the content cap and the lesson
shape.

```bash
seed.mjs validate-memory   # reads the log off disk — no stdin needed
```

## Leak remediation

If a real credential lands in `log.jsonl` anyway:

1. **Rotate the credential immediately.** This is the fix; deleting the line is no substitute.
2. **Sync to latest, delete the offending line, push immediately.** Deleting against a stale base
   lets a `union` merge re-admit the line.
3. **Grep the merged log for the deleted entry's `id`:**
   ```bash
   git pull && grep -F '"id":"<deleted-entry-id>"' .seed/memory/log.jsonl
   ```
   Any output means step 2 runs again against the synced state.
4. **Record a secret-free incident entry**: a `mistake` or `gotcha` saying what leaked and how,
   without the credential.

Scrubbing git history (`git filter-repo`/BFG) is a separate ops task; this feature ships no tooling
for it.

## Writing: `/seed remember`

`/seed remember` (`reference/remember.md`) is the log's **single write path**, run on an agent's
own judgment, never unattended and never as a routine close step. It owns the capture test, routing
to `CONTEXT.md` or an ADR, and the entry's type.

- **In a Batch**, the agent records **Trackbacks** in an Issue's `## Trackbacks` section or a fix
  commit's `Trackbacks:` line. The **Lesson sweep** judges them after the review and routes each to
  the log (when `active` or `local`), `CONTEXT.md`, an ADR, or a suggested Issue
  ([implement](../reference/implement.md#the-lesson-sweep)).
- **Outside a Batch**, `/seed fix` asks the full four-part test after a verified fix. At a guardrail
  stop it asks only whether the trace is non-derivable and could recur, and offers only `dead-end`
  and `gotcha`.

The script enforces the rest regardless of caller:

```bash
seed.mjs remember --file <path-to-entry.json>
```

- Order: resolve state (refuse on `paused`/`inactive`) → guardrail scan (also in `local`) →
  schema check → append. A guardrail hit blocks the write before anything touches disk.
- A lesson or `supersede` without the lesson shape is refused, naming the first missing label.
- The entry travels as a JSON file, never as arguments, to dodge Windows newline truncation.
- The script generates `id` and `ts` and ignores any in the file.

## Reading: the Lesson catalog

The `SessionStart` hook injects the **Lesson catalog** into the agent's context on every source: a
fresh start, a resume, `/clear`, and compaction. A subagent gets none.

```bash
seed.mjs lesson          # the catalog
seed.mjs lesson <id8>    # one lesson in full: label, feature, content
```

`seed.mjs lesson` serves a Host without hooks; `/seed implement` runs it when no catalog arrived.
`seed.mjs start` prints one `memory:` line with the lesson count and this command. With memory
`inactive`, the hook adds nothing, `start` prints no memory line, and `seed.mjs lesson` prints one
line saying memory is off. `paused` and `local` read normally; `paused` freezes only appends.

The catalog:

- Lists every live lesson, whatever its feature or the claimed Issue, newest first.
- Prints each as `- [<type> <id8>] <When>`, with `repo-global` before the type for a `"*"` lesson.
  `<id8>` is the first 8 characters of the live record's `id`. `seed.mjs lesson` resolves any id on
  a supersede chain to the live lesson; a tombstoned one prints that it was retracted, with its
  reason.
- Marks a lesson `stale` when it has `paths` and none matches a file in `git ls-files`: a tombstone
  candidate. `seed.mjs lesson <id8>` and `seed.mjs lessons` mark it too, and the full lesson prints
  its `paths`.
- Cuts the When at 150 characters on a word boundary; a lesson without the lesson shape shows the
  opening of its content.
- Stays under 9,000 characters in the hook; past that, the oldest lines give way to one line
  counting the rest. Claude Code cuts one injected string at 10,000.

Every reader resolves the log the same way:

- A lesson with no `feature` reads as repo-global. The write path refuses such entries, but the
  read path keeps every entry it ever accepted reachable.
- A superseded lesson surfaces only in its corrected form, following the chain to its end; a chain
  ending in a tombstone hides it. A control whose target is absent is inert.
- Duplicate `id`s collapse, and lessons sort newest-first by `ts`; file order is never trusted.
- Malformed lines are skipped, never thrown on.

The code lives in `.claude/skills/seed/scripts/memory/digest.mjs` (`liveLessons`, `findLesson`) and
`memory/recall/`.

## Path triggers

Before a `Read`, `Write`, `Edit`, or `MultiEdit`, the `PreToolUse` hook matches the file's
repository-relative path against the `paths` of every live lesson and hands each match over in full
through `additionalContext`: label, content, the two verdict lines, and a note that a lesson that
does not fit needs neither. The tool call proceeds unchanged. A file outside the repository or under
`.seed/memory/` triggers nothing; the hook checks the tool name before the memory state.

- **Once per agent.** A subagent gets a lesson again even when its parent already saw it, since it
  starts with an empty context.
- **Re-armed by compaction.** After a `SessionStart` with source `compact` or `clear`, the main
  agent gets each matching lesson again.
- **Idempotent.** A repeated `tool_use_id` gets the same answer and writes nothing. Without
  `tool_use_id`, each lesson arrives once.
- **Within budget.** Matches render in catalog order within 9,000 characters, leaving room for one
  line naming the rest by short id. A call another hook denies hands over and records nothing.

## The Shown-lesson record

`.seed/.local/recall.json` records every lesson shown in full, by a Path trigger or `seed.mjs
lesson <id8>`: its id, the time, the session, the agent (`null` for the main agent), the ticket
bound to the session (`null` before a claim), the route (`path` with the matched file, or
`lesson`), and the tool event's id. Every write prunes showings older than 14 days. The file is
machine-local; with memory `inactive` nothing reads or writes it.

- `seed.mjs start` binds the session's unbound showings to the ticket it claims, unless a
  compaction or clear re-armed them.
- `seed.mjs close` adds a `Lessons-shown: <id8> <id8> …` trailer beside `Ticket:` on the commit
  carrying the ticket file, naming every lesson shown while that ticket was bound, in any session.
  Showings after a session's last claim reach no trailer.
- Close prints the Shown lessons whose Issue carries neither verdict line, commits anyway, then
  points each `wrong` one at `/seed remember`. With memory `inactive`, close ignores the record.

## Counting use: `seed.mjs lessons`

A Shown lesson gets one verdict, in the Issue's Built section or a Batch-review fix commit's body
(`/seed implement` step 5, `/seed fix` step 6):

- `Lesson <id8> applied: <the evidence its Check names>` when it changed what the agent did.
- `Lesson <id8> wrong: <why>` when its content was false for work it fits: a step it prescribes failed, or its claim no longer holds. The Lesson sweep
  sharpens or retracts it.

A lesson that did not fit the work gets no line.

```bash
seed.mjs lessons [<feature>]   # one feature's lessons and the repo-global ones; every scope without an argument
```

It prints the count of live lessons in scope, never applied, and never shown, then one line per
lesson: type, short id, applied count and latest date, shown and wrong counts, and content.
Never-applied lessons come first, oldest first. A lesson shown often and never applied needs
narrower `paths` or a sharper When; one never shown needs better `paths`. A line citing any id on a
supersede chain counts toward the live record. It reads the log, `.seed/issues/`, and commit bodies,
and writes nothing. With memory `inactive` it prints one line saying so. Code:
`.claude/skills/seed/scripts/memory/applied.mjs`.

`seed.mjs lessons --candidates [<feature>]` prints every live lesson as one JSON record per line
(a candidates file) with `id`, `type`, `feature`, `repoGlobal`, `paths`, `applied`, `lastApplied`,
`shown`, `wrong`, `lastWrong`, `misses`, `history` (every record on its supersede chain, oldest
first, with short `id`, `ts`, `wrong` (the count of wrong lines citing that id), and `content` on
all but the newest, whose wording is the record's), and `content`. `misses` sums, per wording, its
wrong lines, or one when a sharpening replaced it: a rewrite of a wording that has the
`LESSON_LABELS` shape, so neither a reformat into the shape nor a `paths`-only supersede counts. It
orders by `misses`, then applied count, then the latest dated verdict. It reads and prints the same
as `seed.mjs lessons`. Code: `.claude/skills/seed/scripts/memory/candidates.mjs`.

## Merging

`.gitattributes` sets `.seed/memory/*.jsonl merge=union`, git's built-in driver that keeps both
sides' lines, so every reader treats file order as untrusted.

Any two controls on one target form a fork. Each branch ends on its own, so a tombstone retracts
only its own branch. `seed.mjs lessons` marks each `forked with <id8>`, `seed.mjs lesson` with a
shared id names both, and a line citing a shared id counts toward each. The Lesson sweep ends the
fork with one supersede holding both sharpenings and one tombstone for the other.

## Limits

No command shrinks the log file. A stale lesson leaves the catalog only through a `supersede` or
`tombstone` written by `/seed remember`. See `docs/adr/0005-agent-memory-is-self-contained.md`.
