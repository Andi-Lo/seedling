---
Title: Design and build seed:memory-consolidate
Status: needs-triage
Blocked by: none
---

## What to build

The memory log's condensation command — the two levels the v1 feature deliberately deferred
(`.seed/issues/agent-memory/research/07-read-path-and-bloat.md`, "operationalizing
condensation"):

- **Checkpoint + rotate**: collapse the log's history into a condensed baseline and archive the
  old segments, so the append-only file stops growing without bound.
- **Promote**: lift recurring lessons out of memory into the durable surfaces — a repo-wide fact
  into `CONTEXT.md`, a hard decision into an ADR — and tombstone the promoted entries.

Today the digest prints a condense hint past ~200 lines/25KB, and the only shipped mechanism is
superseding/tombstoning stale lessons via `/remember` (see `docs/agents/memory.md`, "What's not
built yet"). This ticket designs the real command: the rotation/archive layout, what triggers a
run (manual invocation — the repo has no CI), how promotion judgment works (an LLM-run reflective
pass, per the research's leading proposal), and what of it ships to consumers.

Per `docs/adr/0005-agent-memory-is-self-contained.md`: shipped surfaces reference only shipped
mechanisms, so the digest hint and `docs/agents/memory.md` start naming this command **in the
same commit that builds it** — the name appears nowhere ahead of the implementation.

`Status:` is `needs-triage` because the design questions above are genuinely open — this wants a
grill (or at least a design pass) before acceptance criteria can be checkable.

## Acceptance criteria

- [ ] TODO — filled in once the design questions are settled and the ticket is re-triaged
