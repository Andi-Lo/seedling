---
Title: The Lesson catalog reaches the agent at session start
Status: done
Blocked by: none
---

## What to build

The spec's "Memory state", "The Lesson catalog", "Delivery", and "`seed.mjs lesson [<id8>]`" (user stories 1–7, 26, 27): the agent learns what memory holds before its first prompt, and `start` stops printing lesson bodies.

What the spec does not say:

- **Recording a Shown lesson waits for 03.** `seed.mjs lesson <id8>` prints the lesson here; the record it writes arrives with the record itself.
- **The stale marker waits for 02.** No lesson has `paths` yet, so the catalog has nothing to mark.
- **The `session-start check` entry returns only `systemMessage` today when its plan has a message,** and `null` when it has none. The catalog joins `additionalContext` beside that message on `SessionStart` only, and the entry no longer returns `null` when the catalog is present.

## Acceptance criteria

- [x] A `SessionStart` hook payload returns the Lesson catalog in `additionalContext` for every `source`: one line per live lesson of every feature, `repo-global` before the type for a `*` lesson, the When (or, without one, the opening of the content) cut at 150 characters on a word boundary with `…`, newest first, under one header line naming the count and `seed.mjs lesson <id8>`.
- [x] Past 9,000 characters the oldest lines give way to one line naming how many more `seed.mjs lesson` lists.
- [x] A `SubagentStart` payload returns no catalog.
- [x] `seed.mjs lesson` prints the catalog; `seed.mjs lesson <id8>` prints the live lesson in full — label, feature, and content — resolving any id on its supersede chain; a tombstoned lesson prints that it was retracted, with the reason.
- [x] `seed.mjs start` prints one memory line, the lesson count and `seed.mjs lesson`, in place of the digest.
- [x] With memory `inactive`, or no log, the hook adds no memory context, `start` prints no memory line, and `seed.mjs lesson` prints one line saying memory is off.
- [x] `/seed implement`'s reference tells an agent whose Host delivered no catalog to run `seed.mjs lesson`, and a presence test anchors it.
- [x] `docs/memory.md`'s "Reading" section describes the catalog, its delivery, and `seed.mjs lesson`; the feature no longer filters what an agent sees.
- [x] Unit tests cover the catalog formatter; `dispatch.integration.test.mjs` covers the `SessionStart` and `inactive` cases; `seed.integration.test.mjs` covers `start`'s memory line and both forms of `seed.mjs lesson`.

## Built

- `.claude/skills/seed/scripts/memory/catalog.mjs` — pure catalog formatting (`lessonSummary`, `catalogLine`, `formatCatalog` with its budget, `formatLesson`), beside `digest.mjs` in the memory feature folder, test beside it (`catalog.test.mjs`).
- `.claude/skills/seed/scripts/memory/lesson.mjs` — `seed.mjs lesson [<id8>]`, a thin shim registered in `seed.mjs`'s command table.
- `digest.mjs` gains `findLesson`, which resolves any id on a supersede chain to the live lesson or reports it retracted, missing, or ambiguous; `buildDigest` and `findLesson` share one entry builder. `formatDigest` is gone with the digest it printed.
- `state.mjs` gains `readActiveLog`: the state check before any read of the log, shared by the hook, `seed.mjs lesson`, and `start`.
- Entry point: a `lesson catalog` entry in `hooks/registry.mjs` on `SessionStart` only. Placement: its own entry rather than a branch of `session-start check`, since `combineOutputs` already joins both entries' `additionalContext`, and the session-start check stays about the environment.
- `start` prints one indented `memory:` line under `pipeline:` in place of the digest, and nothing at all with memory off or no lesson. With memory on and no log, `seed.mjs lesson` prints "no lessons yet" rather than "memory is off", since memory is on.
- Every shipped sentence about the digest now describes the catalog: `docs/memory.md` (intro, Schema's `feature`, Reading, Merging), `issue-tracker.md` (claim output, Built format), `implement.md` (Read once, step 5), `fix.md`, `log-validation.mjs`'s comments, and `/seed remember`'s intro, Fields table, "Which feature?", 400-character rationale, and Confirm step.
- Re-planning: `/seed remember`'s "Which feature?" moved here from #05, since `start` stops printing the digest in this commit and its text would be false until #05. #05's criterion narrows to the sweep's Gather step.
- Lesson b431008e applied: the three new files were intent-added (`git add -N`) before `npm run test:scripts:fast`, and the coverage tests passed with them visible.
- Lesson 012c3b93 applied: the added prose was grepped for until, no longer, previously, used to, replaces, now; the only hits are a test fixture's tombstone reason.
- Lesson 6caa61d5 applied: the worktree was cut from local `master` with `git worktree add` after merging `origin/master`, so the unpushed tickets were present at claim.
