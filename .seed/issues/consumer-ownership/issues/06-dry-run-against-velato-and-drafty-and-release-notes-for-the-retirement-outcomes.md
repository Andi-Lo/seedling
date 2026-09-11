---
Title: Dry run against velato and drafty and release notes for the retirement outcomes
Status: done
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

- [x] Dry-run output for velato and drafty is recorded in this ticket's `## Comments`, listing
      every `removed`/`orphaned` line for the moved docs and nothing unexpected.
- [x] Every `orphaned` line's message names the mirrored `docs/agents/<name>.md`.
- [x] README's report vocabulary lists `removed` and `orphaned` with next actions.
- [x] `.seed/issues/harness-node-modules/spec.md` carries a dated note pointing at
      **Removed**/**Orphaned** as the retirement mechanism for its code paths.
- [x] `npm run test:scripts` passes.

Dry run of this branch's `bin/seedling.mjs apply --dry-run` against the two real consumers
(`I:\workspace\velato`, `I:\workspace\drafty`), read-only (nothing written, no `npm install`, no
`backfill-base`, no `migrate` run there), at commit e5ef7a5.

For the ten moved docs (`docs/agents/{domain,issue-tracker,memory,triage-labels,writing,tracker-internals,wayfinding}.md`,
`docs/WORKFLOW.md`, `docs/explainers/README.md`, `docs/agents/quality-gate-hooks.md`), both
consumers came out identical: nine `removed`, one `orphaned`. No `collision`, no silent skip, and
no `config` path reported under retirement in either report.

## velato

```
removed         docs/WORKFLOW.md
removed         docs/agents/memory.md
removed         docs/explainers/README.md
removed         docs/agents/writing.md
removed         docs/agents/domain.md
removed         docs/agents/triage-labels.md
removed         docs/agents/tracker-internals.md
removed         docs/agents/wayfinding.md
removed         docs/agents/issue-tracker.md
orphaned        docs/agents/quality-gate-hooks.md  (this path is now your Project doc: keep only your own additions here; seedling's text lives at .seed/agents/docs/quality-gate-hooks.md)
```

## drafty

```
removed         docs/agents/domain.md
removed         docs/agents/issue-tracker.md
removed         docs/agents/memory.md
removed         docs/agents/triage-labels.md
removed         docs/agents/writing.md
removed         docs/explainers/README.md
removed         docs/WORKFLOW.md
removed         docs/agents/tracker-internals.md
removed         docs/agents/wayfinding.md
orphaned        docs/agents/quality-gate-hooks.md  (this path is now your Project doc: keep only your own additions here; seedling's text lives at .seed/agents/docs/quality-gate-hooks.md)
```

Both reports' remaining lines (`created`/`updated`/`repaired`/`kept`/`default-changed`/`merged`)
are unrelated to this ticket's retirement outcomes. The `.gitignore`/`.prettierignore` conflicts and
velato's `scripts/setup.mjs` collision already appeared in apply-ownership ticket 12's dry run and
predate this branch — nothing new here.

Two facts worth recording, both already fixed on this branch under ticket 01's trailer before this
dry run was taken:

1. The ticket expected drafty's `writing.md` and `issue-tracker.md` to come out as known orphans,
   the way the spec's problem statement described them. They instead come out `removed` in both
   consumers: a later apply had already overwritten those two files on both trees, so their content
   matches the marker hash again and there is no local edit left to preserve. The actual orphan in
   both consumers is `quality-gate-hooks.md`, whose local edits do survive.
2. Two fixes were needed before the real trees produced these clean outcomes, both committed under
   ticket 01's trailer during this run:
   - `0137580` — legacy markers predate the marker's `classes` map, so the manifest now declares
     `RETIRED` paths with their class (`scripts/lib/dist-manifest.mjs`).
   - `e5ef7a5` — an orphaned doc already sitting at its own `docs/agents/<name>.md` path is told to
     trim to its own additions rather than "move" to its own path.

These are the "goes back to 01 as a `/fix`" cases this ticket anticipated; no further fix is needed
here.
