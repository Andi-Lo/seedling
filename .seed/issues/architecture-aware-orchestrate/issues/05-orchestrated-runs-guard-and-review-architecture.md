---
Title: Orchestrated runs guard and review architecture
Status: ready-for-agent
Blocked by: 02, 03, 04
---

## What to build

An orchestrated run guards architecture while it builds and reviews it once at the end.

At the gate the user sets the autonomy dial for the run: on the three triggers (file outside home, unlisted seam, unnamed module) either halt with a briefing that carries what's built, what remains, the proposed amendment and its effect on the tickets still ahead; or amend the spec, continue, and list the amendment in the completion report. Default is halt. The handoff packet drops Seams and Placement, which `/implement` now reads by rule, and carries only what no file holds: the gate's decisions, cross-ticket context, and ordering reasoning.

The final review adds the Architecture axis when the run leaves the spec with no open tickets. The gate shows that decision ("runs: feature completes" or "skipped: N tickets remain") and the user can override it there or with free text in the invocation such as "no architecture review". A follow-up ticket that completes the feature again gets the review over its own branch's diff. Findings route through `/fix`. The completion report lists defaults taken and spec amendments made.

Spec: "The architectural stop-gate has three named triggers", "Architecture is a third `/code-review` axis", "One gate".

## Acceptance criteria

- [ ] The gate offers the autonomy dial with halt as default, and the run honours it on each of the three triggers
- [ ] A halt on an architectural trigger briefs the user with what's built, what remains, and the proposed amendment; a self-amend edits the spec and lists it in the report
- [ ] The handoff packet no longer carries Seams or Placement
- [ ] The final review runs the Architecture axis only when the run completes the feature, shown at the gate and overridable there or by free text in the invocation
- [ ] The completion report lists defaults taken and spec amendments made
- [ ] `.claude/skills/` mirrors the change; format, lint, contract check, and `test:scripts` pass
