---
State: effort
---

## What to build

Four small process/tooling changes that separate the tracker's two conflated notions of
"feature" — bounded **efforts** (grill → spec → tickets → done, then sealed) and perennial
**areas** (components like `seed-ui` that accrete tickets forever) — and remove the friction
that pushes idea capture out of the tracker entirely. One doc change, one frontmatter field
plus index changes, and two small CLI verbs. No files move on disk.

## Background

Reached via a design conversation on 2026-08-30, prompted by five pain points with the flat
tracker: overview loss as features multiply, spec drift in generic buckets, INDEX.md not
surfacing where work is actually happening, ticket capture feeling tedious enough to escape
to GitHub Issues, and closing/wontfixing being manual. Key decisions and reasoning:

- **The mental model is GitHub's labels vs. milestones.** An area is a label (perennial,
  never "done"); an effort is a milestone (bounded, ends). The current design makes every
  label also a milestone, which is why an area's spec simultaneously "must stay true" and
  covers a folder that never finishes.
- **Specs are grill receipts, not contracts.** An effort's spec cannot drift because every
  ticket is derived from it and the folder seals when done. An area's spec drifts because
  later tickets were never derived from it. Fix: drop the coverage claim, not sync the spec —
  a spec records what was decided at founding, immutable like a closed ticket. A later
  ticket that diverges cites the spec and states the divergence (precedent:
  `.seed/issues/seed-ui/issues/10-board-view-grouped-by-status.md` vs. its founding spec's
  kanban rejection). If triage accepts the divergence, the ticket text (or an ADR) is the
  new decision record.
- **Grills always produce efforts.** The skills (`/grill-with-docs` → `/to-spec` →
  `/to-tickets`) correctly never "extend" an existing spec — that would reopen a sealed
  record. What was missing is legitimacy for the other lane: tickets entering an area
  directly via `seed:new-issue` / the intake bucket, without a grill. When work inside an area
  outgrows a ticket, it gets grilled into a _new effort folder_ with its own spec. Effort
  slug proliferation is throughput (they seal and collapse to one index line); area
  proliferation was the rot to avoid.
- **Considered and rejected: a physical `archive/` folder** for finished features. It's a
  presentation concern solved with a destructive move — it would break every `Ticket:`
  trailer path in git history (see `.seed/issues/seed-ui/issues/08-*.md` for how much one
  rename already costs), break cross-feature `Blocked by` references, and buy nothing the
  index's collapsed Done section doesn't already provide. Lifecycle lives in metadata
  (`State:` frontmatter), never in location.
- **Capture friction is a decision-deferral problem, not a UI problem.** `seed:new-issue`
  demands a feature slug up front — "which bucket? does it need a spec?" is exactly the
  decision an item-in-passing hasn't earned. The fix is an intake bucket that asks for nothing
  but the item; a fuller `seed` CLI would not fix this if it still asks for a feature
  first. Working names: `.seed/issues/intake/` with `seed:capture`. A themed name
  ("seedbed" with `seed:sow`) was chosen on 2026-08-30 and reverted the same day: metaphor
  stays out of mechanism names — the rule from branding ticket 01, promoted to ADR 0006
  (`docs/adr/0006-brand-lives-in-the-prefix-not-the-mechanism.md`) after this near-miss.
  Final noun settles at triage, bounded by the ADR ("inbox" also rejected, on taste).
- **Process fixes before dashboard work.** These four changes are each small; the seed-ui
  backlog (tickets 06–11) stays `needs-triage` until the process layer stops hurting, so
  the tracker doesn't become the product.

## Design

Each deliverable is one ticket; details and open questions live there.

1. **Doc change:** `docs/agents/issue-tracker.md` (and `docs/WORKFLOW.md` where it touches
   specs) declare specs immutable founding records and describe the cite-don't-sync rule
   for divergence.
2. **`seed:capture`** (working name): zero-decision capture into `.seed/issues/intake/`;
   triage later promotes items to a real feature or wontfixes them.
3. **`State: effort | area` (+ `done`) in spec.md frontmatter**, with `seed-index.mjs`
   grouping/sorting by it and by last activity, so the index answers "where is work
   happening right now."
4. **`seed:wontfix`** (or a batch `seed:triage` verb): close tickets as wontfix outside the
   `seed:close` implement ritual, index regenerated.

## Out of scope

- Moving or archiving feature folders on disk — rejected above.
- An `Area:` linkage field on effort specs (grouping efforts under their parent area in the
  index/UI). Skipped in v1 — at current scale, naming convention does the job; noted as the
  escape hatch if effort count grows.
- seed-ui rendering of the new `State:` field — that's a seed-ui ticket once this lands.
- A general `seed` CLI wrapper — still under consideration separately.
- Retroactively editing existing specs' prose to fit the new model; they only gain the
  `State:` line.
