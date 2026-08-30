---
Title: Render specs and a feature-level view
Status: needs-triage
Blocked by: none
---

## What to build

The generator (`.seed/ui/generator.mjs`) only walks `<feature>/issues/` — `spec.md`, `map.md`,
and research files are invisible to the viewer, so the UI shows the ticket queue but not the
reasoning behind it. Add a feature-level view: the rendered spec with that feature's issues
listed under it, making the UI the reading surface for the whole tracker rather than issues
only.

Open design questions for triage: navigation shape (a feature page vs. an expandable
feature header in the existing flat list — the founding spec rejected a sidebar, and that
decision should be honored or explicitly revisited), whether research/map files render too,
and how the search tokens interact with a feature-scoped view.

## Acceptance criteria

- [ ] TODO — filled in once the design questions are settled and the ticket is re-triaged
