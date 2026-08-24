---
Title: Replace the unreadable gitGraph in the workflow tutorial
Status: done
Blocked by: none
---

## What to build

Ticket 13 drew the branching model in `docs/WORKFLOW.md` as a mermaid `gitGraph`, and it renders badly: commit labels come out tiny, rotated 45°, and low-contrast. That comes from the renderer's built-in gitGraph theme, not the diagram source, so it cannot be fixed portably from inside the fence — theme overrides don't travel across GitHub and other mermaid renderers.

Redraw the same content — tickets born on master, branch per ticket merging back, a finding's ticket closed on the branch it was found on — as a plain `flowchart`, which renders node text at normal size everywhere.

## Acceptance criteria

- [x] The branching-model diagram is a mermaid `flowchart`, no `gitGraph` remains in the doc
- [x] It still shows tickets landing on master first, per-ticket branches merging back, and the finding exception
- [x] `npm run format` and `npm run lint` pass

## Comments

Found by the user reviewing ticket 13's deliverable after it closed.
