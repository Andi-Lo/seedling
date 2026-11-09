# Lessons reach an agent by catalog and path trigger, not by feature

An agent learns what the memory log holds from the **Lesson catalog**, one line per live lesson,
which the session-start hook hands it before its first prompt. A lesson arrives in full when the
agent touches a file its **Path trigger** names, or when the agent runs `seed.mjs lesson <id8>`.
Close records each ticket's **Shown lessons** in a `Lessons-shown:` trailer. A lesson's `feature`
is provenance: it names where the lesson came from and filters `seed.mjs lessons <feature>`, and
it no longer decides what an agent sees. Decided 2026-11-08 while grilling the `lesson-recall`
spec; the research is `.seed/issues/agent-memory/research/10-recall-without-bloat.md`.

This reverses `agent-memory/spec.md`'s "`feature` is the primary retrieval key". The claim digest
printed every in-scope lesson in full: 19,406 characters for `harness-hardening`, 8,556 for a new
feature. It keyed recall on the work item, while lessons are about files and commands that
outlive the feature that found them, so a finished feature buried its lessons. And it travelled
on `seed.mjs start`'s stdout, where an agent's `| tail -5` dropped every lesson.

## Considered Options

- **Keep the feature-scoped digest on stdout and add verdicts at close** — rejected. It fixes
  neither the size nor the burial, and the agent's own pipe still decides whether it reads it.
- **Take triggers from backticked paths in a lesson's text** — rejected. Backticks also hold
  commands and function names, a glob would clutter the prose, and rewording a lesson would
  silently change when it fires. The `paths` field costs a supersede per legacy lesson.
- **Generate `.claude/rules/` files with `paths:` frontmatter from the log** — rejected. Claude
  Code would load them natively, but pi would get nothing, the generated tree would need
  regenerating on every log change, and nothing would record which lessons were shown.
- **Deliver the catalog after `seed.mjs start` through a `PostToolUse` hook** — rejected. pi
  drops `PostToolUse` context, and the catalog no longer depends on the claim.
- **Refuse a close that lacks a verdict for each Shown lesson** — deferred. Applied lines shipped
  on 2026-11-05, too recently to show agents skip them. The shown count measures that first.

## Consequences

- Every session with memory on pays about 3.5KB for the catalog, re-sent after compaction.
  Subagents get Path triggers and no catalog.
- A lesson about a file reaches every session that touches the file, whatever is claimed. A
  lesson with no `paths` reaches an agent only through its catalog line.
- A legacy lesson gains `paths` only through a supersede, which also rewrites it into When / Do /
  Check / Because. A supersede without `paths` keeps the original's trigger, as it already keeps
  the original's `type` and `feature`.
- `seed.mjs lessons` sets shown against applied and wrong. A lesson shown often and never applied
  calls for sharpening; one never shown calls for a better trigger. Lessons shown in a session
  that closes no ticket go uncounted.
- On a Host without hooks the rule lives in text (ADR 0007): `start` names the lesson count and
  `seed.mjs lesson`, which with no id prints the catalog, and `/seed implement` tells the agent
  to run it.
