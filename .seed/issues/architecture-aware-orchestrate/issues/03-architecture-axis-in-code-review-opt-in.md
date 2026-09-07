---
Title: Architecture axis in code-review, opt-in
Status: ready-for-agent
Blocked by: 01
---

## What to build

`/code-review architecture` runs a third review sub-agent, off by default, beside Standards and Spec. It reads the spec's Placement and Seams, `/codebase-design`, and the diff, and asks: did every new file land in the declared home; does the module expose the named interface and nothing more; did any seam appear or move outside the list; is the result deep or a pass-through. Its instructions live in a disclosed reference file so the always-loaded body stays lean. Per-ticket reviews stay Standards plus Spec, no slower than today.

A spec with no Placement section makes the axis skip with a note. `docs/WORKFLOW.md` names the review under "PR now, or keep going?" so the manual path runs it once at the end of a branch as part of the ritual. Findings route through `/fix` like any other.

Spec: "Architecture is a third `/code-review` axis, opt-in, feature-scoped".

## Acceptance criteria

- [ ] `/code-review` accepts `architecture` as an opt-in axis and runs it as a parallel sub-agent grounded in Placement, Seams, and `/codebase-design`
- [ ] Invoking `/code-review` without the axis name behaves exactly as before
- [ ] A spec without Placement makes the axis skip with a note
- [ ] `docs/WORKFLOW.md`'s "PR now, or keep going?" names the architecture review as the last step before a PR
- [ ] `.claude/skills/` mirrors the change; format, lint, contract check, and `test:scripts` pass
