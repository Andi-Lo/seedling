---
State: effort
---

## Problem Statement

An agent working in a repository with memory on sees its lessons at one moment, `seed.mjs start`, and only the lessons whose `feature` matches the claimed Issue plus the repo-global ones. Four things go wrong with that.

- **The digest is too big to read.** `start` prints every lesson in scope in full. A `harness-hardening` claim prints 17 lessons in 19,406 characters; a brand-new feature still gets 8,556 characters of repo-global lessons, relevant or not. Seventeen of the 20 live lessons predate the When / Do / Check / Because shape and run up to 2,122 characters each.
- **The digest can be cut away.** It travels on `start`'s stdout, between the `pipeline:` line and the close instructions. An agent that runs `start` through `| tail -5` keeps the close instructions and never sees a lesson.
- **The feature slug hides lessons where they apply.** Lessons attach to files and commands, which outlive the feature that found them. `ticket-closure` and `worktree-sync` have no open Issues, so their lessons never print again, although the files they warn about are still edited. A session that claims nothing — a subagent, a `/seed fix` with no claim — sees no lessons at all. Claim time is also the wrong moment: the agent does not yet know which files it will touch.
- **"Never applied" cannot be read.** `seed.mjs lessons` counts applied lines, but nothing records whether a lesson was ever shown, so a lesson nobody needed and a lesson nobody saw look the same. Lessons that name a file that no longer exists (`.claude/hooks/lib/`, `seed-start.mjs`) still print as if they held.

Research and measurements: `.seed/issues/agent-memory/research/10-recall-without-bloat.md`, sections 4 and 5. The decision record: [ADR 0015](../../../docs/adr/0015-lessons-reach-an-agent-by-catalog-and-path-trigger.md).

## Solution

Lessons reach an agent the way the rest of the field delivers memory: a short catalog always, the full lesson at the moment it applies, and a count of what was shown against what helped.

- **The Lesson catalog arrives before the first prompt.** The session-start hook hands the agent one line per live lesson — type, short id, and the opening of its When. The agent cannot filter it away, and compaction brings it back. `seed.mjs lesson <id8>` prints one lesson in full; `seed.mjs lesson` with no id prints the catalog.
- **A lesson can name the files it is about.** An optional `paths` field holds globs. When the agent reads, edits, or writes a matching file, the `PreToolUse` hook hands it the full lesson, once per session, whatever Issue is claimed and whether or not any is.
- **Close records what was shown.** The close commit carries a `Lessons-shown:` trailer, and close lists the Shown lessons without an `applied` or `wrong` line. It never refuses over them.
- **`seed.mjs lessons` sets shown against applied and wrong**, so a lesson shown often and never applied stands apart from one never shown.
- **A lesson whose files are gone says so.** When a lesson's `paths` match no tracked file, the catalog and `seed.mjs lessons` mark it `stale`: a tombstone candidate.
- **The feature slug is provenance.** It stays on every lesson and filters `seed.mjs lessons <feature>`; it no longer decides what an agent sees.

## Approach

**Recommended:** Catalog through the session-start hook, Path triggers through a new `PreToolUse` registry entry, and the Shown-lesson record committed as a trailer. `digest.mjs` gains a catalog formatter and drops the feature gate; the `session-start check` entry in `hooks/registry.mjs` adds the catalog to `SessionStart`'s `additionalContext`; a new `lesson recall` entry matches a tool call's file against lesson `paths`; both record Shown lessons under `.seed/.local/`; `close.mjs` turns a ticket's Shown lessons into a trailer; `applied.mjs` counts trailers and both verdicts.
**Why:** It reuses every piece already in place — `SessionStart` and `PreToolUse` routing in `.claude/settings.json`, `additionalContext` in `combineOutputs`, pi's `interpretSessionStart` and `interpretPreToolUse`, local state through `localStatePath`, the `Ticket:` trailer in `buildCommitMessage`, and the commit-body scan in `seed.mjs lessons`. It costs a schema field, a backfill of `paths` through supersedes, and about 3.5KB of every session's context.

#### Alternatives considered

- **Derive triggers from backticked paths in the lesson text** — the hook extracts repo-relative paths from each lesson's `content` and matches the touched file against them; no schema change. — trade-off: the 8 file-naming lessons trigger with no backfill, at the cost of precision: backticks also hold commands and function names, a trigger cannot name a glob without cluttering the prose, and rewording a lesson silently changes when it fires.
- **Generate Claude Code rules from the log** — a script writes one `.claude/rules/<lesson>.md` with `paths:` frontmatter per path-scoped lesson, which Claude Code loads natively. — trade-off: no hook code and Bash reads covered, at the cost of Host parity (pi gets nothing), a generated tree to regenerate on every log change, and no record of which lessons were shown.
- **Deliver the catalog after `seed.mjs start` through a `PostToolUse` hook** — only sessions that claim pay for it. — trade-off: a smaller context bill, at the cost of pi, whose `interpretPostToolUse` passes only a block reason, and of tying a per-session catalog to the claim.
- **Keep the feature-scoped digest on stdout and add verdicts at close** — trade-off: the smallest change, at the cost of none of the size, burial, or `| tail` loss fixed.

## User Stories

1. As an agent starting a session, I want the Lesson catalog in my context before my first prompt, so that I know what the memory log holds without running anything.
2. As an agent, I want each catalog line to show the lesson's type, short id, and the moment it applies, so that I can tell from the line alone whether to open it.
3. As an agent whose context was compacted or cleared, I want the catalog again, so that compaction does not erase what memory holds.
4. As an agent, I want `seed.mjs lesson <id8>` to print one lesson in full, so that I can read a lesson the catalog made look relevant.
5. As an agent, I want `seed.mjs lesson` to accept the short id of a superseded record and print the lesson's live form, so that an id from an old Issue or commit still leads to the current lesson.
6. As an agent on a Host without hooks, I want `seed.mjs lesson` with no id to print the catalog, and `start` to name it, so that lessons still reach me through text.
7. As an agent claiming an Issue, I want `start` to print one memory line instead of every lesson, so that the claim output stays short and holds nothing a pipe can cost me.
8. As an agent about to read, edit, or write a file, I want every lesson whose `paths` match it delivered in full before the tool runs, so that the lesson arrives when it applies.
9. As an agent, I want each lesson delivered at most once per session, so that repeated edits to one file do not repeat it.
10. As an agent whose context was compacted, I want a path-triggered lesson delivered again on its next match, so that a lesson lost to compaction comes back.
11. As a subagent, I want path-triggered lessons for the files I touch even when my parent already saw them, so that my empty context still gets them.
12. As an agent working without a claimed Issue, I want path-triggered lessons all the same, so that an unclaimed `/seed fix` gets the lessons for the files it touches.
13. As an agent touching a file a closed feature's lesson names, I want that lesson delivered, so that a finished feature does not bury what it learned.
14. As an agent, I want a delivered lesson to say how to record that it helped or was wrong, so that I know the two verdict lines.
15. As an agent, I want to write `Lesson <id8> applied: <evidence>` or `Lesson <id8> wrong: <why>` in the Built section or a fix commit body, so that a Shown lesson leaves a verdict.
16. As an agent closing an Issue, I want close to list the Shown lessons without a verdict and commit anyway, so that I can add a verdict I forgot without being blocked by one that does not apply.
17. As a maintainer, I want the close commit to carry a `Lessons-shown:` trailer, so that the record survives the worktree it was made in.
18. As an agent in a Batch, I want each close to list only the lessons shown while its own ticket was claimed, so that one ticket's lessons are not credited to the next.
19. As a maintainer, I want `seed.mjs lessons` to report shown, applied, and wrong per lesson, so that I can tell a lesson nobody needed from a lesson nobody saw.
20. As a maintainer, I want `seed.mjs lessons <feature>` to keep filtering by the feature a lesson came from, so that I can review one feature's lessons.
21. As the Lesson sweep, I want a `wrong` verdict treated like a Missed lesson, so that a lesson an agent found wrong is sharpened or retracted.
22. As an agent recording a lesson about a file, I want `/seed remember` to ask for `paths`, so that the lesson fires the next time that file is touched.
23. As the Lesson sweep, I want to add `paths` when it records a lesson that names a file, and to give an existing file-naming lesson its `paths` through a supersede, so that lessons gain triggers as they are touched.
24. As a maintainer, I want a supersede without `paths` to keep the original's trigger, so that a sharpening that omits the field does not silently disarm the lesson.
25. As an agent and a maintainer, I want a lesson whose `paths` match no tracked file marked `stale` in the catalog and in `seed.mjs lessons`, so that a lesson about a deleted file is retired instead of trusted.
26. As a pi user, I want the catalog and path-triggered lessons delivered the same way, so that the Host makes no difference.
27. As a user who turned memory off, I want no catalog, no lesson injected, no Shown-lesson record, and no trailer, even with Shown lessons recorded before I turned it off, so that `inactive` means off on every surface.
28. As a maintainer, I want `seed.mjs validate-memory` to refuse a `paths` value that is not an array of non-empty strings, so that a malformed trigger never lands.
29. As an agent reading `.seed/memory/log.jsonl` itself, I want no lesson to fire, so that inspecting the log does not inject it.

## Seams

- **The memory modules' pure functions**, through their existing unit tests: `buildDigest` and the catalog formatter in `digest.test.mjs`; verdict and trailer counting in `applied.test.mjs`; `paths` validation in `log-validation.test.mjs`. The path matcher and the Shown-lesson record are pure functions beside them, unit-tested the same way.
- **`seed.mjs hook SessionStart` and `seed.mjs hook PreToolUse`**, through `dispatch.integration.test.mjs`: a `SessionStart` payload returns the catalog; a `PreToolUse` payload naming a matching file returns the lesson once, nothing the second time, and the lesson again after a `compact` `SessionStart`.
- **The commands end to end**, through `seed.integration.test.mjs`: `start` prints the memory line, `lesson` prints the catalog, `lesson <id8>` the body, `lessons` marks `stale` and counts shown and verdicts.
- **`seed.mjs close`**, through `close-ritual.integration.test.mjs`: a seeded Shown lesson becomes a `Lessons-shown:` trailer and a listed missing verdict, and the close still commits.
- **The text contract**, through the existing presence tests (`remember-rules-presence.test.mjs`, `lesson-sweep-presence.test.mjs`), extended to `paths`, verdicts, and the hookless catalog step.

## Placement

- **Area.** The memory feature: its scripts folder, `docs/memory.md`, `/seed remember`'s reference, and the Lesson sweep and step 5 in `/seed implement`'s reference. Three touch points outside it: the `session-start check` entry and one new entry in the hook registry, `toHookEvent` in the dispatcher, and the trailer in the tracker's close.
- **Interface.** `seed.mjs lesson [<id8>]`; the optional `paths` field on a lesson record; the two verdict lines; the `Lessons-shown:` trailer. `seed.mjs start` keeps one memory line; `seed.mjs lessons` keeps its arguments and gains columns.
- **Conventions it follows.** One scripts folder per feature, each command a thin I/O shim over a pure module, tests beside their module (ARCHITECTURE.md). Hook checks live in the dispatcher's registry, run twice with the same result, and fail open (ARCHITECTURE.md "Hook portability", "Idempotency"). Machine-local state lives under `.seed/.local/` (ADR 0010). A rule that must hold everywhere lives in text, and the hook accelerates it (ADR 0007). Shipped surfaces name only shipped mechanisms (ADR 0005). Lessons reach an agent by catalog and Path trigger (ADR 0015).

## Implementation Decisions

### Memory state

- Every surface this spec adds checks `readMemoryState(root)` first and does nothing when it is `inactive`: the catalog in the `session-start check` entry, the `lesson recall` entry, `seed.mjs lesson`, `start`'s memory line, and close's trailer, list, and `wrong` hint. `start`'s `printMemoryDigest` already returns on `inactive` this way.
- The check comes before any read of the log and any write to `.seed/.local/recall.json`. The Frozen hook block still runs `seed.mjs hook` on every event, since other checks share the dispatcher; an `inactive` memory costs those entries one read of `state.json`. The `lesson recall` entry tests the tool name before the state, so a `Bash` or `Grep` call costs nothing.
- Close ignores `recall.json` entries while memory is `inactive`, so Shown lessons recorded before memory was turned off never reach a trailer.
- `paused` and `local` read and fire as `active` does: `paused` freezes appends to the log, and `recall.json` is local state, not the log.

### The Lesson catalog

- One line per live lesson, every feature: `- [<type> <id8>] <When>`, with `repo-global` before the type for a `*` lesson as today. The When text is cut at 150 characters on a word boundary, with `…` appended when cut. A lesson without a `When:` label (17 of today's 20) shows the opening of its `content` the same way. A Stale lesson carries `stale` after its label.
- One header line: the lesson count, `seed.mjs lesson <id8>` for a full lesson, and that a lesson with `paths` arrives when a matching file is touched.
- Ordered as `buildDigest` orders today, newest first. Twenty lines come to about 3.5KB. Past 9,000 characters the oldest lines give way to one line naming how many more `seed.mjs lesson` lists, which keeps the text under Claude Code's 10,000-character `additionalContext` cap.
- `formatDigest`'s full-body output goes. `seed.mjs lessons` keeps printing full content, since it is the maintainer's report.

### Delivery

- The `session-start check` entry adds the catalog to `SessionStart`'s `additionalContext` for every `source` (`startup`, `resume`, `clear`, `compact`). It adds nothing when memory is `inactive` or the log is missing. `SubagentStart` gets no catalog: a subagent is narrow, its brief carries what it needs, and Path triggers cover its files.
- pi receives it through `interpretSessionStart`, which already maps `additionalContext` to context.
- `start` replaces the digest with one line: the lesson count and `seed.mjs lesson`.
- `/seed implement`'s reference tells an agent whose Host delivered no catalog to run `seed.mjs lesson` (ADR 0007).

### `seed.mjs lesson [<id8>]`

- With no id, prints the catalog.
- With a short id or any longer prefix of a record id, resolves it along the supersede chain, as `countApplied` already credits a superseded id to the live record, and prints the live lesson: label, feature, `paths`, and full `content`. A tombstoned lesson prints that it was retracted, with the tombstone's `reason`.
- Opening a lesson records it as a Shown lesson, so a Host without hooks still feeds the shown count.
- With memory `inactive` it prints one line saying so, like `seed.mjs lessons`.

### The `paths` field

- Optional on lesson records and on `supersede` records: an array of non-empty strings, each a glob over repository-relative, forward-slash paths, in the syntax `gate/structure/structure.mjs`'s `globToRegExp` already accepts (`*`, `**`, `?`). That matcher moves to a place both features import, rather than a second copy.
- Not valid on `tombstone`. `validateRecordSchema` checks the shape; old lines lack the field, so the check needs no baseline gating (lesson `ffd24a9d`).
- The guardrail scans it like every other field, through `guardrailScanText`.
- A lesson gains `paths` after the fact only through a `supersede`, since the log is append-only. A supersede carries the lesson shape, so backfilling a legacy lesson also rewrites it into When / Do / Check / Because.
- A supersede's own `paths` wins; without one, the live lesson keeps the original's, as `buildDigest` already keeps the original's `type` and `feature`. An empty array clears the trigger.

### Path triggers

- A new `lesson recall` entry in `HOOKS` runs on `PreToolUse` for `Read`, `Edit`, `MultiEdit`, and `Write`. It does nothing when memory is `inactive` or the log is missing.
- It turns `tool_input.file_path` into a repository-relative path, skips paths outside the repository and `.seed/memory/` itself, and matches it against the `paths` of every live lesson, regardless of `feature`.
- It returns the matching lessons not yet shown to this agent as `hookSpecificOutput.additionalContext`, with `permissionDecision` omitted, so the tool call proceeds unchanged (lesson `75a059e7`). Each lesson renders as its label, its full content, and one line naming the two verdict lines.
- Lessons are added in catalog order until the next would cross 9,000 characters; the rest are listed as catalog lines with `seed.mjs lesson`. Legacy lessons reach 2,122 characters, so two or three full ones can match at once.
- pi receives the same text: `interpretPreToolUse` already maps `additionalContext` to context appended to the tool result.

### The Shown-lesson record

- `.seed/.local/recall.json`, written through `localStatePath`, holds per session id the lessons shown, each with its full id, the time, the ticket bound to the session when it was shown (read from `.seed/.local/sessions.json`, `null` without a claim), the agent id (`null` for the main agent), and how it arrived (`path` with the matched file, or `lesson`).
- `toHookEvent` gains `agentId` from the payload's `agent_id`, which Claude Code sets on tool events inside a subagent, and `source` from `SessionStart`'s payload.
- Once-per-session means once per session id and agent id. A `SessionStart` with source `compact` or `clear` re-arms the main agent's path triggers; the record keeps its entries for close.
- Entries older than 14 days are pruned, the same window `pruneSessions` uses. The file is per worktree and never committed; the trailer is the durable record.

### Close

- `seed.mjs close` reads the Shown lessons recorded against this ticket, across sessions (a resumed session closes under a new id, which is why `baselineForTicket` reads by ticket), and adds `Lessons-shown: <id8> <id8> …` to the commit through `buildCommitMessage`, beside `Ticket:`. No Shown lessons, no trailer.
- It prints the Shown lessons that have no `applied` or `wrong` line in the Issue, citing any id on the lesson's supersede chain, and commits anyway.
- After the commit, each `wrong` verdict prints a line naming the lesson and `/seed remember` for the supersede or tombstone.
- Lessons shown with no ticket bound — a Batch-review fix, an unclaimed session — reach no trailer and go uncounted.

### Counting

- `applied.mjs` reads `Lesson <id8> applied:` and `Lesson <id8> wrong:` lines from Issues and commit bodies, and `Lessons-shown:` trailers from commit bodies; the `git log --grep` in `lessons.mjs` widens to match both.
- `formatLessons` shows shown, applied, and wrong per lesson. Never-applied lessons still sort first.

### The feature slug

- `buildDigest` stops filtering by feature for the catalog. `seed.mjs lessons <feature>` keeps the filter. The `feature` field stays required on write, and `"*"` stays as the Repo-global lesson's provenance and label.
- `/seed remember`'s "Which feature?" section, `docs/memory.md`'s "Reading" section, and the Lesson sweep's Gather step change to match.

### Staleness

- A lesson is `stale` when it has `paths` and none of them matches a file in `git ls-files`. A lesson without `paths` is never stale.
- The catalog and `lessons` compute it at read time and write nothing.

### The Lesson sweep and `/seed remember`

- `/seed remember` step 3 gains `paths` in its field table and a writing rule: a lesson whose When names a file sets `paths` to that file or the narrowest glob covering it.
- The sweep's Route step sets `paths` on each lesson it records that names a file, and supersedes a file-naming legacy lesson with `paths` when it touches one. Its Match step reads the Batch's `wrong` verdicts alongside Trackbacks.

## Testing Decisions

- A good test drives the public seam with a small log fixture and asserts on printed text or returned hook output, never on module internals. The existing `digest.test.mjs` and `applied.test.mjs` build logs inline from records; follow them.
- Path matching and the Shown-lesson record are pure and fast: unit tests cover a glob hit, a miss, a path outside the repository, `.seed/memory/` excluded, once per session and agent, a subagent getting a lesson its parent saw, re-arming after `compact`, the 9,000-character budget, and ticket attribution across two claims in one session.
- The hooks are tested end to end through `dispatch.integration.test.mjs`, which already feeds payloads to `seed.mjs hook`.
- Each surface has an `inactive` case: the `SessionStart` and `PreToolUse` payloads return no memory context and leave `recall.json` unwritten, `seed.mjs lesson` prints its one line, and a close with a seeded `recall.json` commits with no trailer and no list.
- Close follows `close-ritual.integration.test.mjs`: a scratch repository, a claimed ticket, a seeded `recall.json`, and assertions on the trailer, the printed list, and that the commit landed.
- `seed.integration.test.mjs`'s "start prints each digest lesson on one line with its short id" becomes the memory-line test; new cases cover `seed.mjs lesson` with and without an id.
- The presence tests guard the new text in `/seed remember`, the Lesson sweep, and `/seed implement`'s hookless catalog step.

## Out of Scope

- **Command triggers for `Bash`** (a lesson firing on `git rm` or `execFileSync`). Most lessons without a file name a command, so this is the natural next spec; this one leaves the schema open for a second field.
- **File paths inside Bash commands** (`cat`, `sed -n`). Claude Code's own `paths:` rules match them; parsing a shell command for paths is its own design.
- **`Grep` and `Glob` calls.** Their `path` argument names a search root, not a file the agent is about to use.
- **A catalog for subagents.** Path triggers cover them; revisit if subagents miss lessons without a file.
- **Refusing a close that lacks verdicts.** The shown count measures first whether agents skip them (ADR 0015).
- **Counting lessons shown with no ticket bound.**
- **Expiry dates and automatic retirement.** ADR 0014 rejects guessed obsolescence; `stale` and `wrong` give evidence, and a person or the sweep still writes the tombstone.
- **A per-scope cap.** ADR 0014 deferred it until a digest crowds; a catalog line costs about a tenth of a body, and the 9,000-character guard only protects the hook cap.
- **Embeddings, ranking, or rewriting the log in place.** They break the plain-file, `union`-merged design ADR 0005 protects.
- **Backfilling `paths` on today's 8 file-naming lessons as its own task.** The Lesson sweep does it when it touches them.

## Further Notes

- **Firmest:** the catalog and `seed.mjs lesson` (the pattern five systems share, and the measurements are this repository's); delivery through `SessionStart` and `PreToolUse` (both already route through `seed.mjs hook`, `additionalContext` on `PreToolUse` is confirmed by lesson `75a059e7`, and pi carries both); staleness (one `git ls-files`).
- **Least explored:** ticket attribution in the Shown-lesson record across resume and a Batch's several claims, and how `agent_id` behaves for in-process teammates. The Claude Code hooks docs confirm `agent_id` on subagent tool events; nothing here has run against one.
- **Staleness has evidence already.** Two live lessons name paths this tree no longer has: `234df92e` (`.claude/hooks/lib/`) and `d315bbc2` (`seed-start.mjs`). Once given `paths`, they would show `stale` on the first run.
- **Tickets.** A slicing that ships alone at each step: the catalog, `seed.mjs lesson`, `start`'s memory line, and `SessionStart` delivery; the `paths` field with validation and `/seed remember`'s rule; the Path-trigger hook with the Shown-lesson record; the trailer, close's list, and the counts; staleness; the sweep's text.
- **Lesson curation.** `lesson-curation/spec.md` deferred "Scope lessons by file pattern … Revisit if digests still carry lessons that do not fit the work." This spec is that revisit.
