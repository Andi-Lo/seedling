---
Title: What a learning-loop should capture
Status: resolved
Blocked by: none
---

Type: research

## Question

For a learning-loop memory whose whole purpose is "don't let a fresh agent repeat
a mistake or re-discover a dead-end another agent already hit," what content is
worth recording, and what is noise?

Research and recommend, with citations:

- **Taxonomies of "lessons learned"** — from agent memory research and from
  human developer practice — and what makes a finding _reusable_ vs. one-off.
- **Signal-vs-noise criteria** — a capture-worthiness test that keeps the log
  high-signal instead of a firehose.
- **How to phrase an entry** so a future agent can act on it (the mistake AND its
  correction, the abandoned approach AND why).
- **What to explicitly NOT store** — transient state, restatements of
  `CONTEXT.md`/ADRs, secrets, and anything trivially derivable from git or the
  code itself.

Deliverable: a cited recommendation for the **categories of thing** a
learning-loop entry should capture (e.g. mistake+correction, abandoned-approach+
why, non-obvious repo fact, gotcha) and the capture-worthiness test behind them.
Directly feeds the taxonomy decision (#05) and the write-triggers decision (#06).

Boundary with #02: #02 is mechanics (how memory is stored/retrieved/pruned); this
is content-selection (what deserves to be an entry at all).

## Answer

Full findings: [`../research/03-what-to-capture.md`](../research/03-what-to-capture.md)

The reusable-memory prior art (Reflexion, ExpeL, Generative Agents, Voyager) and
human post-mortem practice (Google SRE blameless postmortems, NASA's
significant/valid/applicable lesson test) converge: store the **corrected lesson,
not the episode**, and gate hard so the log stays high-signal.

**Capture-worthiness test** — an entry earns its place only if it is all four:

1. **Costly** — rediscovering it costs real work (NASA "significant").
2. **Non-derivable** — not already in `CONTEXT.md`, an ADR, the code, or `git log`.
3. **Actionable** — names the concrete correction (NASA "applicable"; SRE follow-up).
4. **Recurring / likely-to-recur** — a future agent could hit the same wall
   (ExpeL importance-count, Generative Agents poignancy). Verified beats guessed
   (Voyager stores only verified skills).

**Categories** (each carries _both halves_ — trap and way out):

- Mistake + correction — "did X, failed because Y, do Z instead" (Reflexion shape).
- Abandoned approach + why — so the next agent doesn't re-walk a dead-end.
- Non-obvious repo fact / gotcha — real, costly, undocumented constraint.
- Confirmed working recipe — verified, expensive-to-derive solution (Voyager).
- Cross-task good practice — a pattern earned by recurrence, not asserted once.

**Never store:** transient/session state; restatements of `CONTEXT.md`/ADRs/
closure notes; anything derivable from git or the code; secrets/business-internals;
blame and affect (record the systemic cause, not the actor); unverified
speculation dressed as fact.

**Phrasing:** trigger → lesson → correction; specific over vague; self-contained;
systemic not personal; written at the moment of learning.

Directly feeds the taxonomy decision (#05) and write-triggers decision (#06).
