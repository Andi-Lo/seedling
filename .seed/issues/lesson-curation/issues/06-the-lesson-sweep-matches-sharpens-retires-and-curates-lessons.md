---
Title: The Lesson sweep matches, sharpens, retires, and curates lessons
Status: ready-for-agent
Blocked by: 02, 03, 04, 05
---

## What to build

The spec's "The Lesson sweep", "The end report", and "Records" (user stories 16–21, 26, 28–31, and 33): the sweep turns Trackbacks and applied lines into evidence and curates every scope it touches.

What the spec does not say:

- **The existing Lesson sweep presence test asserts today's four steps,** so it changes in the same commit as the sweep's text.
- **Gather reads applied lines from two places:** the Built sections of the Batch's Issues and the bodies of the Batch's fix commits, the same places it already reads Trackbacks from.

## Acceptance criteria

- [ ] The Lesson sweep in `/seed implement` runs Gather, Match, Judge, Route, Curate, Record, and Commit as the spec lists them, and skips Match, Curate, and Record with memory off.
- [ ] Match makes a Trackback that matches a lesson in scope a missed lesson, never a duplicate.
- [ ] Route sharpens a first miss with a supersede that names the failed part, and retires a second miss with reason `missed twice`, suggesting an Issue when the pitfall was costly.
- [ ] Curate rewrites or retires legacy-shaped lessons, fixes or retires lessons with dead paths, and trims each scope to its cap weakest first, each retirement carrying its reason.
- [ ] Record writes one sweep record when a lesson was applied or missed.
- [ ] The end report's `Lessons` section carries the missed-lesson verdicts, the applied line, and one line per rewrite or retirement.
- [ ] ADR 0014 records the decision, the cheap-mistakes argument, and the rejected alternatives; `CONTEXT.md` defines **Missed lesson**, **Applied lesson**, and **Lesson cap**, and extends **Lesson sweep**.
- [ ] The memory harness doc's Writing section describes the curating sweep, and its "What's not built yet" names only checkpoint and rotation.
- [ ] The Lesson sweep presence test anchors each new step and end-report line.
