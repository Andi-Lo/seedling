Title: Repo-agent memory — a learning loop for the seedling repo
Label: wayfinder:map

## Destination

A locked design + spec for a **repo-agent memory skill**: an append-only JSONL
event log, stored under `.seed/`, that gives agents cross-session continuity in a
repo — a **learning loop** so a fresh agent inherits the mistakes, dead-ends, and
hard-won findings of the agents before it instead of starting at zero.
Per-project opt-in via a four-state lifecycle (**inactive** by default →
**active** / **paused** / **local**). Guardrailed so credentials, tokens, and
business-internals never land in it. The design is done when both research
unknowns and every design fork are resolved thoroughly enough to hand to
`/to-spec` → `/to-tickets` → `/implement`.

## Notes

- **Plan, don't do.** This effort produces decisions, not a built skill. The
  normal pipeline builds it afterwards. (Wayfinder default; not overridden.)
- **Domain:** append-only JSONL memory under `.seed/`. When committed (the
  `active` state), the merge strategy is git's `union` driver (`.gitattributes`),
  never a real merge — entries are append-only and independent.
- **Per-project lifecycle:** the feature ships **inactive** (off by default); a
  repo opts into **active** (committed), **paused** (readable, writes frozen), or
  **local** (gitignored). A toggle script moves between states (ticket 09).
- **Architecture is event sourcing:** the raw `log.jsonl` is an **immutable event
  stream** (source of truth, never edited); the read surface is a **derived,
  regenerable digest** (a projection); corrections **supersede by id**, never
  edit; condensation **snapshots the projection** and may checkpoint/rotate the
  log into archive segments — it never mutates history. Immutability is about the
  raw log, not what the agent reads. Detail and the condense-job design live in
  ticket 07.
- **Skills every session should consult:** `/grilling` and `/domain-modeling`
  for the design tickets; `/research` subagents resolve the research tickets.
- **Existing durable surfaces this must NOT duplicate:** `CONTEXT.md` (domain
  language), `docs/adr/` (hard decisions), closure notes + `Ticket:` trailers
  (why code exists). Memory holds the ephemeral, granular learnings those
  deliberately drop.

## Decisions so far

<!-- one line per resolved ticket: gist + link; zoom the ticket for detail -->

- [Secret-guardrails for a committed memory log](issues/01-secret-guardrails-for-a-committed-memory-log.md) — layered scanning net (regex+entropy, skill→validator→CI), block new entries, rotate-then-delete leaks; business-internals need human judgment, not tooling.
- [Agent-memory mechanics and prior-art](issues/02-agent-memory-mechanics-and-prior-art.md) — just-in-time retrieval via a cheap index (grep/filter over tags, not vectors); corrections are new `supersede` lines keyed to a prior id; bloat controlled by a periodic pass compacting a derived, regenerable digest while the raw log stays immutable.
- [What a learning-loop should capture](issues/03-what-a-learning-loop-should-capture.md) — capture the corrected lesson (not the episode) only when it's costly + non-derivable + actionable + recurring; 5 entry categories, each pairing the trap with its fix.
- [Log taxonomy and JSONL entry schema](issues/05-log-taxonomy-and-jsonl-entry-schema.md) — closed 6-value `type` enum (4 lesson: `mistake`/`dead-end`/`gotcha`/`recipe` + 2 control: `supersede`/`tombstone`); required `id`(randomUUID)/`ts`(ISO-8601)/`type`/`content`, optional `feature`/`tags`/`session`, `supersedes` on control records; single free-text `content` (no structured halves), no `expiry` field; per-line `union`-tolerant validator (#05 specs it, #08 wires it).
- [The write path — triggers, guardrail enforcement, leak-deletion](issues/06-the-write-path-triggers-guardrail-enforcement-leak-deletion.md) — mostly inherited from #01/#03; single write path `/remember`, invoked ad hoc AND seam-nudged (`seed:close`/`/fix`) but never unattended-auto-append; append order = state-check→guardrail→schema→append; leak-deletion is a break-glass runbook (rotate→delete line→incident entry→history-rewrite), NOT a tombstone and NOT automated. Skill-surface (umbrella vs focused) routed to #08 with a focused-surfaces recommendation.

## Not yet specified

- **Distilling the log into durable surfaces** — a consolidation pass promotes
  recurring log findings into ADRs or `CONTEXT.md`, after which they can expire
  from the log. Likely operationalized as the LLM/judgment tier of the scheduled
  condense job specified in ticket 07. Second-order; depends on the taxonomy (05)
  and read-path (07) proving out first.

## Out of scope

- **Analysis-over-findings → auto-generated automations/scripts.** The
  motivating second-order goal: mine the accumulated log for recurring problems
  and generate scripts/automations that smooth the workflow. It is a _consumer_
  built on top of the log and cannot exist until the log accumulates content —
  beyond this destination. Returns as a fresh effort once the log is real.
