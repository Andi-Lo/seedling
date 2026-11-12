---
Title: Each large Seed command file splits so a run reads only the branch it takes
Status: done
Blocked by: none
---

## What to build

A command reads its whole reference file on every run, yet several files carry branches that only one outcome or one sub-agent needs. Move each rare branch into its own file under `.claude/skills/seed/reference/`, linked from the point that takes it, so a run reads the core flow plus the one branch it follows.

The splits, with current sizes:

- `triage.md` (17 KB): "Writing Agent Briefs" and its example briefs go to one file, and "Out-of-Scope Knowledge Base" goes to another. Each is read only on the `ready-for-agent` or `wontfix` outcome. Keep one example brief, not four.
- `prototype.md` (16 KB): "Logic Prototype" and "UI Prototype" go to separate files. "Pick a branch" and "Rules that apply to both" stay in `prototype.md`.
- `help.md` (12 KB): "The phase-boundary tree" gets its own file. `SKILL.md` links to `help.md#the-phase-boundary-tree`, so repoint that link.
- `architecture.md` (12.5 KB): the HTML report format, needed only when the report is written, gets its own file.
- `codebase-design.md` (11 KB): "Deepening" and "Design It Twice" get their own file. The Architecture axis of `review.md` and `testing.md` need only the glossary and principles.
- `review.md` (19 KB): each axis's sub-agent brief and the smell baseline go to per-axis files, so each sub-agent reads only its own brief.

Tests pin phrases and headings in these files (`scripts/lib/*-presence.test.mjs`, `batch-review-presence.test.mjs`, `spike-presence.test.mjs`, `lesson-sweep-presence.test.mjs`). Move each pin to the file that holds the text after the split; do not loosen a pin. `.seed/config.json` exempts the flat `reference/` directory from the structure check, so new files need no exemption. Confirm `seed.mjs check-bundle` accepts each new file, and register any that the dist manifest requires.

Two leftovers from the doctor pass ride along, both blocked by test pins:

- `explore.md`'s spec template duplicates `spec.md`'s. `implement-batch-presence.test.mjs` (around lines 190-205) requires `### Placement` with Area/Interface/Conventions inside `explore.md`. Point the test at `spec.md`, then replace the template with "spec.md's template, plus `## Approach` after Solution and `## Open Questions` before Further Notes".
- `fix.md` says "weigh the same #03 test", which `lesson-sweep-presence.test.mjs:103` pins. Re-pin the test to the capture-worthiness link, then drop the "#03" wording.

## Acceptance criteria

- [x] `triage.md`, `prototype.md`, `help.md`, `architecture.md`, `codebase-design.md` and `review.md` each keep only their core flow, and link to a separate file for each branch listed above.
- [x] Every link and anchor into a moved section resolves, including `SKILL.md`'s link to the phase-boundary tree.
- [x] Each test pin follows its text into the new file, with no pin removed or loosened.
- [x] `explore.md` defers to `spec.md`'s template, and the test pins `spec.md`.
- [x] `fix.md` no longer says "#03 test", and the test pins the capture-worthiness link.
- [x] `seed.mjs check-bundle`, `seed.mjs validate`, lint and `npm run test:scripts:fast` pass.

## Built

- Branch files in `reference/`, each named `<parent>-<branch>.md` and linked from the point that takes it:
  - `triage-agent-brief.md`, with the template and one example, the bug brief;
  - `triage-out-of-scope.md`;
  - `prototype-logic.md` and `prototype-ui.md`;
  - `help-phase-boundary-tree.md`;
  - `architecture-report.md`;
  - `codebase-design-deepening.md`, holding Deepening and Design It Twice;
  - `review-correctness.md`, `review-standards.md` and `review-architecture.md`, one brief per axis sub-agent. `review-standards.md` holds the Standards brief, the smell baseline and the comment baseline.
- `SKILL.md` and `docs/issue-tracker.md` link to `reference/help-phase-boundary-tree.md`.
- `triage.md`'s "Branch files" section names the outcome that reads each branch.
- The bundle contract (`scripts/gate/contract/contract.mjs`) accepts a reference file that a listed reference links to, besides one the router lists, so branch files stay off `SKILL.md`. The alternatives were a router table, which every run reads, and a subdirectory per command, which the contract's link check does not cover. `contract.test.mjs` covers a linked branch file and an orphan linked only from an unlisted file.
- `ARCHITECTURE.md`'s `reference/` row names branch files and their naming convention.
- `explore.md`'s spec draft template defers to `spec.md`'s and keeps only Approach and Open Questions.
- `fix.md` weighs a root-cause trace against the capture-worthiness test link.
- Test pins:
  - the axis-brief pins in `batch-review-presence.test.mjs` read `review-correctness.md` and `review-architecture.md`, and the no-`xfail` check covers both `review.md` and `review-correctness.md`;
  - `implement-batch-presence.test.mjs` pins Placement in `spec.md` and pins `explore.md`'s deferral;
  - `lesson-sweep-presence.test.mjs` pins the capture-worthiness link.
- Split off: fixes/16 repins the sync integration test that was already failing on `master` and blocked this close.

## Trackbacks

- The first `seed.mjs check-bundle` run refused every branch file as "not listed in the router". The Issue expected only the dist manifest to need registering; the bundle contract's router-listing check refused branch files, so it learned to accept a file a listed reference links to.
- The first `seed.mjs close` failed the integration gate step. `bin/sync.integration.test.mjs` still checked the generated rules file for the architecture-document wording that PR #81 moved out of it; that PR ran only the fast tests. fixes/16 repinned it.
- `git stash push -u` refused while the new files were intent-to-add (`git add -N`). `git reset` on those paths cleared it.
