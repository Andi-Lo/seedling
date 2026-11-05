---
Title: Digest entries carry an id and applied lessons leave a line
Status: done
Blocked by: none
---

## What to build

The spec's "The digest" and "Applied lines" (user stories 11–14): an agent sees a citable id beside each lesson and writes down the lesson it acts on.

What the spec does not say:

- **The size anchor and its hint go in one commit with the doc that names them,** per ADR 0005: shipped surfaces name only shipped mechanisms.
- **The fix-commit half belongs in `/seed fix`'s Batch-review clause,** where the agent writing the commit reads it, beside the `Trackbacks:` line.
- **`seed.mjs lessons [<feature>]` counts the applied lines.** Issue 01's baseline found no measurable effect from memory, so the log needs a way to show whether a lesson gets used. The command reads, never writes: it lists each live lesson in scope, all scopes without an argument, with its id8, type, the number of `Lesson <id8> applied:` lines in the Issues under `.seed/issues/` and in commit bodies, and the date of the latest. Lessons never applied come first. It counts lines that already exist, so it needs no new record and no write on read. It is a thin shim over a pure counting function, state-gated like the digest.

## Acceptance criteria

- [x] `seed.mjs start` prints each digest entry on one line as `- [<type> <id8>] <content>`, with `repo-global` before the type for a repo-global lesson, and no timestamp line.
- [x] The size anchor and the condense hint are gone from the code and from the memory harness doc.
- [x] `/seed implement` step 5 asks for `Lesson <id8> applied: <the evidence its Check names>` in the Built section when a digest lesson changes what the agent does.
- [x] `/seed fix` called from a Batch review writes the same line in its commit body.
- [x] The Built format in the tracker doc lists the applied line.
- [x] The digest tests and the `start` integration test assert the new entry format; a presence test anchors the applied line in step 5 and in `/seed fix`.
- [x] `seed.mjs lessons [<feature>]` lists each live lesson in scope with its id8, type, applied count, and latest applied date, never-applied lessons first; with memory `inactive` it prints one line saying so.
- [x] A superseded lesson's applied lines count toward the record that now holds it.
- [x] Unit tests cover the counting function; an integration test covers the command's output; the memory harness doc describes the command.

## Built

- `.claude/skills/seed/scripts/memory/applied.mjs` — the pure counting module beside `digest.mjs`: `countApplied(entries, sources)` and `formatLessons(rows)`, with `applied.test.mjs` beside it.
- `.claude/skills/seed/scripts/memory/lessons.mjs` — the `seed.mjs lessons [<feature>]` shim, registered in `seed.mjs`'s command table; it reads the log, the Issues, and `git log` bodies, and writes nothing.
- Seam: `buildDigest` takes `feature: null` for every scope and returns each entry's supersede `chain`, so a line citing an earlier id counts toward the live record; `entryLabel` gives the digest and the listing one label format.
- The size anchors and the condense hint left `digest.mjs` and the memory harness doc together, per ADR 0005; the doc's "What's not built yet" names `seed.mjs lessons` as the way to find unused lessons.
- The applied-line presence tests extend `scripts/lib/lesson-sweep-presence.test.mjs`, which already anchors `/seed implement` step 6 and `/seed fix` step 6, so no new manifest entry.
