---
Title: The Lesson catalog reaches the agent at session start
Status: ready-for-agent
Blocked by: none
---

## What to build

The spec's "Memory state", "The Lesson catalog", "Delivery", and "`seed.mjs lesson [<id8>]`" (user stories 1–7, 26, 27): the agent learns what memory holds before its first prompt, and `start` stops printing lesson bodies.

What the spec does not say:

- **Recording a Shown lesson waits for 03.** `seed.mjs lesson <id8>` prints the lesson here; the record it writes arrives with the record itself.
- **The stale marker waits for 02.** No lesson has `paths` yet, so the catalog has nothing to mark.
- **The `session-start check` entry returns only `systemMessage` today when its plan has a message,** and `null` when it has none. The catalog joins `additionalContext` beside that message on `SessionStart` only, and the entry no longer returns `null` when the catalog is present.

## Acceptance criteria

- [ ] A `SessionStart` hook payload returns the Lesson catalog in `additionalContext` for every `source`: one line per live lesson of every feature, `repo-global` before the type for a `*` lesson, the When (or, without one, the opening of the content) cut at 150 characters on a word boundary with `…`, newest first, under one header line naming the count and `seed.mjs lesson <id8>`.
- [ ] Past 9,000 characters the oldest lines give way to one line naming how many more `seed.mjs lesson` lists.
- [ ] A `SubagentStart` payload returns no catalog.
- [ ] `seed.mjs lesson` prints the catalog; `seed.mjs lesson <id8>` prints the live lesson in full — label, feature, and content — resolving any id on its supersede chain; a tombstoned lesson prints that it was retracted, with the reason.
- [ ] `seed.mjs start` prints one memory line, the lesson count and `seed.mjs lesson`, in place of the digest.
- [ ] With memory `inactive`, or no log, the hook adds no memory context, `start` prints no memory line, and `seed.mjs lesson` prints one line saying memory is off.
- [ ] `/seed implement`'s reference tells an agent whose Host delivered no catalog to run `seed.mjs lesson`, and a presence test anchors it.
- [ ] `docs/memory.md`'s "Reading" section describes the catalog, its delivery, and `seed.mjs lesson`; the feature no longer filters what an agent sees.
- [ ] Unit tests cover the catalog formatter; `dispatch.integration.test.mjs` covers the `SessionStart` and `inactive` cases; `seed.integration.test.mjs` covers `start`'s memory line and both forms of `seed.mjs lesson`.

## Built
