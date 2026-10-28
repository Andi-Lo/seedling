---
Title: Harness docs, the instruction source, and the architecture conventions move into the bundle
Status: done
Blocked by: #03
---

## What to build

The Harness docs move from `.seed/agents/docs/` into the **Seed bundle**'s docs directory, leaving
`.seed/` as data only. Project docs stay at `docs/agents/<name>.md`.

`WORKFLOW.md` splits by reader and is deleted. Seedling's README gains a condensed tutorial: the
one-paragraph version, the pipeline diagram, a short description of each phase, and the
when-to-reach-for-what table in `/seed <command>` terms. Context handling and phase boundaries go
into the router, start/close details into the tracker doc, and the findings fork into the
instruction source and the `fix` reference. `/seed help` links seedling's README at the tag in the
bundle's version file.

One short instruction source in the bundle generates `.claude/rules/seedling.md`: a pointer to
`/seed`, the tracker location, the findings rule, the pairing of Harness docs with Project docs,
and short forms of the clean English and code comment rules. Seedling's own rules file becomes the
generated output; a test fails when the two drift.

`/seed architecture` surveys placement drift — files outside their area, flat dumps, folders grown
into junk drawers — beside module depth, measured against the structural conventions in
`ARCHITECTURE.md`. `document-architecture` writes and maintains those conventions, including how a
folder groups its files once it grows.

## Divergence from the spec and the original ticket

The spec and the first version of this ticket gave `ARCHITECTURE.md` a placement map that `/seed
spec` would fill `## Placement` from. [ADR
0012](../../../../docs/adr/0012-work-and-review-per-batch-not-per-ticket.md) drops the map: a spec
names only its area and interface, and `ARCHITECTURE.md` holds conventions instead. `batch-workflow`
lands that change in `/to-spec` and `/code-review` before this ticket runs; this ticket carries it
into the bundle and extends the `architecture` survey.

## Divergence from the spec

The spec generates a second instruction file for GitHub Copilot from the same source. Copilot is
out of scope for this effort (decided 2026-10-27, after the spec was written): this ticket
generates the Claude Code rules file only, and keeps the source free of anything Claude-specific so
the Copilot file can follow.

## Acceptance criteria

- [x] No file remains under `.seed/agents/docs/`; the bundle's docs directory holds the Harness docs, and every reference to the old paths is re-pointed.
- [x] `WORKFLOW.md` is gone, seedling's README carries the condensed tutorial, and no file references `WORKFLOW.md`.
- [x] `/seed help` names seedling's README at the installed tag.
- [x] `.claude/rules/seedling.md` is generated from the bundle's instruction source and carries the pointer, tracker location, findings rule, doc pairing, and short writing rules; a test fails on drift.
- [x] `/seed architecture` reports placement drift against `ARCHITECTURE.md`'s conventions beside module depth, and `document-architecture` writes those conventions; no placement map exists.
- [x] The bundle contract check passes over the moved docs.
- [x] The v4 manifest and its coverage tests stay green: paths this ticket moves leave the manifest, which #07 deletes.
- [x] `npm run lint` and `npm run test:scripts` pass.

## Built

- `.claude/skills/seed/docs/` (flat, one file per topic, per `ARCHITECTURE.md`) holds the Harness docs moved from `.seed/agents/docs/`: domain, issue-tracker, memory, quality-gate-hooks, tracker-internals, triage-labels, writing. The explainer-shelf convention moves from `README.md` to `docs/explainers.md` to name it by topic. `.seed/config.json` exempts the folder with the convention's reason. `.seed/` now holds data only (`issues/`, `memory/`, `config.json`, `.local/`).
- `wayfinding.md` is deleted rather than moved: it only described `/wayfinder`, which #03 removed. `triage-labels.md` keeps the typed-Issue `Status:` default it carried.
- The docs name commands as `/seed <command>`, methods as such, and the tracker as `seed.mjs <command>`. `retired-skill-names-presence.test.mjs` now covers `docs/` too.
- `WORKFLOW.md` is split and deleted:
  - seedling's README gains "How the workflow runs": the one-paragraph version, the pipeline diagram, the four phases, and the when-to-reach table in `/seed` terms.
  - The router gains "Context handling", pointing at the phase-boundary tree in `help.md`.
  - `issue-tracker.md` gains "Start and close in detail" (now including the gate step in close) and "Why it's shaped this way".
  - `reference/fix.md` gains "The findings fork".
  - The instruction source states the findings rule.
- `.claude/skills/seed/VERSION` holds `v5.0.0`. `help.md` tells `/seed help` to link `https://github.com/Andi-Lo/seedling/blob/<tag>/README.md#how-the-workflow-runs` with the tag read from that file.
- `docs/instructions.md` is the one instruction source. It has nothing Claude-specific, so a Copilot file can follow. It carries the `/seed` pointer, the tracker location and ritual, the findings rule, the Harness/Project doc pairing, the built-in gate steps, and short writing and code-comment rules.
  - `scripts/instructions/rules.mjs` renders `.claude/rules/seedling.md` as the source under a generated-file note. `seed.mjs rules` writes it, and `rules.test.mjs` covers the content and the render.
  - `scripts/lib/rules-drift-parity.test.mjs` fails when seedling's own rules file drifts from the source. `quality-gate-docs-parity` now checks only the built-in steps, since consumer steps live in config.
  - Placement decision: the source lives in `docs/` beside the Harness docs, because it is prose the bundle owns and `scripts/` holds code. `instructions/` is a new feature folder, added to `ARCHITECTURE.md`'s `scripts/` row.
- `reference/architecture.md` surveys placement drift beside deepening, measured against `ARCHITECTURE.md`'s Structural Conventions: files outside their area, flat dumps, and junk-drawer folders, in their own report section that quotes the convention row. `document-architecture` already wrote those conventions, including when a folder groups by sub-concern, and no placement map exists.
- Manifest: the ten `.seed/agents/docs/` paths join `RETIRED`, `.seed/agents/docs` leaves `MONITORED_DIRECTORIES`, and `harness-doc-links-coverage.test.mjs` is deleted because the bundle contract checks these links. v4 `apply` code and its tests keep the v4 doc paths.
- `ARCHITECTURE.md`'s Transition note no longer lists `.seed/agents/docs/`.
