---
Title: Dry run against velato and drafty and release notes for the retirement outcomes
Status: ready-for-agent
Blocked by: 01, 02, 03, 04, 05
---

## What to build

The retirement outcomes against real marker state, which fixtures cannot prove. Run
`seedling apply --dry-run` from this branch against both consumers under the local workspace
(`velato`, `drafty`), the way apply-ownership ticket 12 did, and read the report for the ten
moved docs: each should be `removed` (untouched copy) or `orphaned` with the mirrored Project doc
in its message (drafty's `writing.md` row and `issue-tracker.md` bullet are known orphans).
Anything else — a `collision`, a silent skip, a `config` path reported — is a bug in 01 or 02 and
goes back there as a `/fix`, not a patch here.

Then the two consumer-facing texts: the README's "Updating later" section gains `removed` and
`orphaned` in the report vocabulary with their next actions, and harness-node-modules' spec gets a
dated cross-reference note that its "how does a copied path get retired" gap is answered by these
outcomes, so its grill starts from there.

## Acceptance criteria

- [ ] Dry-run output for velato and drafty is recorded in this ticket's `## Comments`, listing
      every `removed`/`orphaned` line for the moved docs and nothing unexpected.
- [ ] Every `orphaned` line's message names the mirrored `docs/agents/<name>.md`.
- [ ] README's report vocabulary lists `removed` and `orphaned` with next actions.
- [ ] `.seed/issues/harness-node-modules/spec.md` carries a dated note pointing at
      **Removed**/**Orphaned** as the retirement mechanism for its code paths.
- [ ] `npm run test:scripts` passes.
