---
Title: Lessons carry a Path trigger and a lesson about deleted files shows stale
Status: ready-for-agent
Blocked by: 01
---

## What to build

The spec's "The `paths` field" and "Staleness", plus the `/seed remember` half of "The Lesson sweep and `/seed remember`" (user stories 22, 24, 25, 28): a lesson can name its files, and a lesson whose files are gone says so.

What the spec does not say:

- **The glob matcher moves first, as its own commit.** `globToRegExp` lives in the structure gate today; both features import it from its new home, and the structure gate's tests stay green unchanged.
- **The `stale` marker needs the tracked-file list once per read,** not once per lesson: one `git ls-files` feeds the catalog and `seed.mjs lessons`.

## Acceptance criteria

- [ ] The glob matcher lives where the structure gate and the memory feature both import it; the structure gate's behaviour is unchanged.
- [ ] `seed.mjs validate-memory` and `seed.mjs remember` accept `paths` on a lesson or `supersede` as an array of non-empty strings, refuse any other shape, and refuse `paths` on a `tombstone`; the guardrail scans it.
- [ ] A supersede with `paths` sets the live lesson's trigger; one without keeps the original's; an empty array clears it.
- [ ] A lesson whose `paths` match no tracked file carries `stale` after its label in the catalog and in `seed.mjs lessons`; a lesson without `paths` never does.
- [ ] `seed.mjs lesson <id8>` prints the lesson's `paths`.
- [ ] `/seed remember` step 3 lists `paths` and the rule that a lesson whose When names a file sets `paths` to that file or the narrowest glob covering it; a presence test anchors it.
- [ ] `docs/memory.md`'s "Schema" section describes `paths` and its inheritance, and the reading section describes `stale`.
- [ ] Unit tests cover validation, inheritance along a supersede chain, and staleness against a fixed file list.

## Built
