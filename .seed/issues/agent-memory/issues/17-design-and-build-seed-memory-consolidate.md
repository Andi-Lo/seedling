---
Title: Design and build seed:memory-consolidate
Status: needs-triage
Blocked by: none
---

## What to build

The memory log's condensation command, at one level: **checkpoint + rotate**. It collapses the
log's history into a condensed baseline and archives the old segments, so the append-only file
stops growing without bound (`.seed/issues/agent-memory/research/07-read-path-and-bloat.md`,
"operationalizing condensation").

`lesson-curation/spec.md` covers what this ticket's other two levels once held. Its Lesson sweep
rewrites legacy lessons into a capped shape, and lessons that work stay in the log rather than
being promoted out of it. The sweep retires lessons by rule against a per-scope cap, so the
digest stays bounded. Retirement writes tombstones and supersedes write new lines, so the file
still grows; only a checkpoint shrinks it.

The central design question is merge safety. `.gitattributes` merges the log with git's `union`
driver, which keeps lines from both sides of a conflicting hunk. A branch cut before a checkpoint
still holds the old lines, so merging it after the checkpoint can bring them back beside their
condensed form. The design must say how a checkpoint stays intact across such merges, and
rewriting committed lines bends the log's append-only rule, so the answer belongs in an ADR.

This ticket designs the real command: the rotation/archive layout, what triggers a run (manual
invocation — the repo has no CI), and what of it ships to consumers.

Per `docs/adr/0005-agent-memory-is-self-contained.md`: shipped surfaces reference only shipped
mechanisms, so the digest hint and `.claude/skills/seed/docs/memory.md` start naming this command **in the
same commit that builds it** — the name appears nowhere ahead of the implementation.

`Status:` is `needs-triage` because the design questions above are genuinely open — this wants a
grill (or at least a design pass) before acceptance criteria can be checkable.

## Acceptance criteria

- [ ] TODO — filled in once the design questions are settled and the ticket is re-triaged
