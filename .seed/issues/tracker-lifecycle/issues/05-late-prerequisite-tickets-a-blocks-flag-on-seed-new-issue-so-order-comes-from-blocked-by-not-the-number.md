---
Title: Late prerequisite tickets - a --blocks flag on seed:new-issue so order comes from Blocked by, not the number
Status: ready-for-agent
Blocked by: none
---

## What to build

Ticket numbers are identity, not execution order — they appear in filenames, `Ticket:`
trailers, and `seed:start #N`, so they must never be renumbered. Execution order is
already expressed by `Blocked by:`, and `/orchestrate` already runs open tickets
"blockers first". What is missing is the ergonomics for the common late case: a
prerequisite surfaces after the batch is ticketed (in `/orchestrate` idea mode,
`/explore-spec`, or a human triage pass), and today the only way to slot it in is to
hand-edit `Blocked by:` on every dependent ticket, or worse, renumber.

Make the append-and-block move a single command, and make the resulting order visible:

1. **`--blocks <NN,NN>` on `seed:new-issue`.** Creates the ticket at the next number as
   usual, then rewrites `Blocked by:` on each listed ticket in the same feature to name the
   new one — appending to an existing list, replacing `none`. Refuse (non-zero exit, nothing
   written) if any listed number does not exist in that feature or is already terminal
   (`done`/`resolved`/`wontfix`/`superseded`). Symmetric with the existing `--blocked-by`.
2. **Validator checks the edges.** `seed-validate-issues.mjs` flags a `Blocked by:` entry
   that names a non-existent ticket in the same feature, and a dependency cycle. Free-text
   values that are not `#NN` / `NN` references are left alone (the field is documented as
   free text).
3. **Dependency order is visible.** `seed-index.mjs` lists a feature's open tickets in
   topological order (blockers first, numeric as the tie-break) rather than purely numeric,
   so a reader sees that 05 runs before 01 when 01 is blocked by 05. Wherever `/orchestrate`
   already computes "the tracker's own dependency order", reuse the same function rather
   than a second implementation.
4. **Skills reach for it.** The ticket-split step in `/to-tickets`, `/explore-spec`, and
   `/orchestrate`'s planning reference say explicitly: a prerequisite discovered late gets
   the next number plus `--blocks`; never sub-numbers (`01a`) and never renumbering.
   `docs/agents/issue-tracker.md` states the identity-vs-order rule in one sentence.

Out of scope: an explicit `Order:`/`Priority:` field (would duplicate `Blocked by` and
drift), renumbering tooling, and cross-feature blocking edges.

## Acceptance criteria

- [ ] `npm run seed:new-issue -- <feature> "<title>" --blocks 1,3` creates the ticket and
      updates `Blocked by:` on tickets 01 and 03 in one run; `none` is replaced, an existing
      list is appended to, and the frontmatter still validates.
- [ ] `--blocks` naming a missing or terminal ticket exits non-zero and writes nothing.
- [ ] `seed-validate-issues.mjs` fails on a `Blocked by:` reference to a ticket that does
      not exist in the feature, and on a cycle; free-text values still pass. Runs in the
      existing `Stop` gate with no extra wiring.
- [ ] `INDEX.md` lists open tickets per feature in dependency order; the ordering function
      lives in `lib/seed-tracker.mjs` and is the one `/orchestrate` documentation points at.
- [ ] `/to-tickets`, `/explore-spec`, and `/orchestrate` planning docs describe the
      late-prerequisite move as append + `--blocks`, and `docs/agents/issue-tracker.md`
      records that numbers are identity, `Blocked by` is order.
- [ ] Ordering, `--blocks` rewriting, and validator edge checks are covered by tests in the
      repo's existing style (`npm run test:scripts` stays green).
