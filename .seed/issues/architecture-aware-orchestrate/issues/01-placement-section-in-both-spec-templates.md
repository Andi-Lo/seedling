---
Title: Placement section in both spec templates
Status: ready-for-agent
Blocked by: none
---

## What to build

A spec written on either path carries a **Placement** section beside **Seams**, so the decision "where does this feature live, and does it get its own module" is made before the ticket split, in `/codebase-design`'s vocabulary.

`/to-spec`'s inline template and `/explore-spec`'s disclosed spec template both gain the section with three parts: **Home** (the directory or package the feature owns, new or extended), **Interface** (the one or two things callers import; everything else internal), **Convention it follows** (whether the repo groups by feature or by kind). `/explore-spec` also gains a Seams section, which it lacks today.

Two reasoning moments feed it. The exploring agent reports how the repo already groups code, so the placement question has ground to stand on. The drafting agent reads `/codebase-design` before writing the section and answers whether the feature deserves to be a deep module and where.

Spec: `.seed/issues/architecture-aware-orchestrate/spec.md`, "Placement in the spec, before the split". No executable test covers skill prose; verification is by inspection plus the structural gates, as ticket 05 under `skills-to-grill` recorded.

## Acceptance criteria

- [ ] `/to-spec`'s template and `/explore-spec`'s spec template both carry a Placement section with Home, Interface, and Convention, placed beside Seams
- [ ] `/explore-spec`'s exploring agent is told to report the repo's grouping convention, and its drafting agent is told to read `/codebase-design` before writing Placement
- [ ] `/to-spec` step 2 asks the placement question alongside the seam question and checks both with the user
- [ ] `.claude/skills/` mirrors the change via `npm run skills:sync`; `npm run format`, `npm run lint`, the skills contract check, and `npm run test:scripts` pass
