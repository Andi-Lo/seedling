---
Title: Harness docs, the instruction source, and the placement map move into the bundle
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

`/seed architecture` surveys placement drift — files outside their home, flat dumps, folders grown
into junk drawers — beside module depth. `document-architecture` gains a placement map, a section
of `ARCHITECTURE.md` that maps each area of the code to its folder, and `/seed spec` fills a spec's
`## Placement` section from it.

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
- [ ] `/seed architecture` reports placement drift beside module depth, and `/seed spec` fills `## Placement` from the placement map.
- [ ] The bundle contract check passes over the moved docs.
- [ ] The v4 manifest and its coverage tests stay green: paths this ticket moves leave the manifest, which #07 deletes.
- [ ] `npm run lint` and `npm run test:scripts` pass.
