---
Title: The Lesson sweep gives lessons Path triggers and acts on wrong verdicts
Status: done
Blocked by: 02, 04
---

## What to build

The Lesson sweep half of the spec's "The Lesson sweep and `/seed remember`" and "The feature slug" (user stories 20, 21, 23): the sweep keeps triggers current and treats a `wrong` verdict as a Missed lesson; the text stops describing the feature as what decides recall.

What the spec does not say:

- **Text only.** No script changes; `seed.mjs lessons <feature>` already filters by feature.

## Acceptance criteria

- [x] The sweep's Route step sets `paths` on each lesson it records that names a file, and supersedes a file-naming lesson without `paths` when it touches one.
- [x] The sweep's Match step reads the Batch's `wrong` verdicts alongside its Trackbacks and handles each as a Missed lesson.
- [x] The sweep's Gather step describes the feature as provenance, not as what an agent sees (`/seed remember`'s "Which feature?" moved to #01).
- [x] Presence tests anchor the Route, Match, and Gather text.

## Built

- `/seed implement`'s Lesson sweep: Gather runs `seed.mjs lessons` over every live lesson, keeps `<feature>` as a narrowing by provenance, and collects the Batch's `Lesson <id8> wrong:` lines; Match treats a wrong line as a missed lesson, narrows `paths` that reached the wrong file, and retracts a lesson that holds nowhere; Route points at `/seed remember`'s `paths` rule and adds `paths` when Match sharpens a file-naming lesson without them.
- `scripts/lib/lesson-sweep-presence.test.mjs` anchors the new Gather, Match, and Route text.
