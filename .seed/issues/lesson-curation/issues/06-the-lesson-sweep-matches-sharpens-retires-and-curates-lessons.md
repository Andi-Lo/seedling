---
Title: The Lesson sweep treats a matched Trackback as a missed lesson
Status: done
Blocked by: 02, 03
---

## What to build

The Match step of the spec's "The Lesson sweep" and its end-report line (user stories 16–18): a Trackback that matches a lesson in scope means the lesson failed, and the sweep sharpens it. Issue 01's baseline found the old sweep already supersedes a matched lesson two runs in three; an explicit rule makes it reliable.

What the spec does not say:

- **Only Match and the sharpening ship.** Retirement on a second miss, the sweep record, the cap, and Curate wait until a log outgrows its digest (Issue 01's closing note); without a sweep record, a second miss is not detectable, so the sweep sharpens every miss.
- **The existing Lesson sweep presence test asserts today's four steps,** so it changes in the same commit as the sweep's text.

## Acceptance criteria

- [x] The Lesson sweep in `/seed implement` gains a Match step between Gather and Judge, skipped with memory off.
- [x] Match makes a Trackback that matches a lesson in scope a missed lesson, never "not recorded because it duplicates a lesson".
- [x] A missed lesson is sharpened by a supersede in `/seed remember`'s shape: it rewrites the When when the agent did not recognize the moment, or the Do and Check when the agent followed the lesson and still hit the pitfall.
- [x] Gather lists the scope's lessons with `seed.mjs lessons <feature>` for each feature the Batch's Issues belong to.
- [x] The end report's `Lessons` section reads `→ missed lesson <id8>: sharpened its <When | Do and Check>` for a matched Trackback.
- [x] `CONTEXT.md` defines **Missed lesson** and **Applied lesson**.
- [x] The Lesson sweep presence test anchors Match, the never-a-duplicate rule, and the end-report line.

## Built

- `/seed implement`'s Lesson sweep gains step 2, **Match**, between Gather and Judge; Gather lists the scope's lessons with Issue 03's `seed.mjs lessons <feature>`, and Judge now holds only unmatched Trackbacks.
- The end report's `Lessons` line adds `→ missed lesson <id8>: sharpened its <When | Do and Check>`.
- `CONTEXT.md` defines **Missed lesson** and **Applied lesson** beside **Trackback**, and **Lesson sweep** names the missed-lesson verdict.
- Two tests in `scripts/lib/lesson-sweep-presence.test.mjs` anchor Match and the end-report line.
