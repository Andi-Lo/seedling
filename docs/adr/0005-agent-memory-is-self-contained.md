# Agent memory assumes only what seedling ships

The agent-memory feature's design borrowed one convention from the authoring machine's personal
plugin ecosystem: a `consolidate-memory` skill there caps a memory file at ~200 lines/~25KB, and
the spec (`.seed/issues/agent-memory/spec.md`, "Read path & digest") adopted that cap as the
digest's size anchor and had the over-size hint name a future `seed:memory-consolidate` command.
That leaked a machine-local dependency into shipped surfaces three ways: code comments in
`.seed/scripts/lib/seed-memory-digest.mjs` attributed the anchor to "this repo's own
`consolidate-memory` skill" (a skill neither this repo nor any consumer has), the printed hint
told agents to run a command that doesn't exist, and `.seed/agents/docs/memory.md` echoed both — so an
agent following the docs or the hint hit a dead reference and had to reason its way out. This ADR
records the correction: **every shipped surface of the memory feature — runtime output, code
comments, docs — assumes only what seedling itself ships.**

## Considered Options

- **Keep the spec's wording: the hint names `seed:memory-consolidate`** — rejected. The command
  is unbuilt, so the hint directs agents (in seedling and in every consumer repo that receives
  the digest through `apply`) at a dead end. A shipped surface must state what is, not what a
  future ticket might build; agents act on instructions literally, and an instruction naming a
  missing command converts a size warning into a failure to debug.
- **Build `seed:memory-consolidate` now so the reference resolves** — rejected. Its two
  condensation levels (log rotation/checkpointing, promotion into `CONTEXT.md`/ADRs) each need
  design work the wayfinder research deliberately deferred
  (`.seed/issues/agent-memory/research/07-read-path-and-bloat.md`), and v1's premise is to let
  real usage show whether the log bloats before designing the condenser.

## The decision

- Shipped surfaces reference only shipped mechanisms. The over-size hint now directs at the one
  condensation mechanism that exists — superseding or tombstoning stale lessons via `/remember`
  — and the size anchor is stated as seedling's own constant (`DIGEST_LINE_ANCHOR` /
  `DIGEST_BYTE_ANCHOR` in `seed-memory-digest.mjs`), with no attribution to where the number
  originally came from.
- External or machine-local skills may inspire a design, and the research files under
  `.seed/issues/agent-memory/research/` keep those citations as closed historical records — but
  the provenance stays there. It never appears in code, runtime output, or `.seed/agents/docs/`.
- Docs state what is. A future capability appears only under an explicit "not built" heading,
  never as an instruction or a named command an agent could try to run.

This deviates from the spec's "Read path & digest" wording; the spec is a closed record, and this
ADR is the live decision that supersedes that detail. When a consolidation command actually
ships, the hint and `.seed/agents/docs/memory.md` change in the same commit that builds it.

## Consequences

- Consumers receive a memory feature with no references outside the `apply`-shipped set — every
  command the digest or docs name is runnable in their repo.
- The size anchor is now an unattributed seedling constant; changing it is a local decision, not
  a question of tracking an external convention.
- Whoever builds a consolidation command later must update the hint and docs as part of that
  work — the pointer direction is "the new command re-earns its mention when it exists", not
  "the name waits in the docs for the command to catch up".
