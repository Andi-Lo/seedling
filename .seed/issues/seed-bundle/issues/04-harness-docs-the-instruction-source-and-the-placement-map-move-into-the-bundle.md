---
Title: Harness docs, the instruction source, and the architecture conventions move into the bundle
Status: ready-for-agent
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

- [ ] No file remains under `.seed/agents/docs/`; the bundle's docs directory holds the Harness docs, and every reference to the old paths is re-pointed.
- [ ] `WORKFLOW.md` is gone, seedling's README carries the condensed tutorial, and no file references `WORKFLOW.md`.
- [ ] `/seed help` names seedling's README at the installed tag.
- [ ] `.claude/rules/seedling.md` is generated from the bundle's instruction source and carries the pointer, tracker location, findings rule, doc pairing, and short writing rules; a test fails on drift.
- [ ] `/seed architecture` reports placement drift against `ARCHITECTURE.md`'s conventions beside module depth, and `document-architecture` writes those conventions; no placement map exists.
- [ ] The bundle contract check passes over the moved docs.
- [ ] The v4 manifest and its coverage tests stay green: paths this ticket moves leave the manifest, which #07 deletes.
- [ ] `npm run lint` and `npm run test:scripts` pass.
