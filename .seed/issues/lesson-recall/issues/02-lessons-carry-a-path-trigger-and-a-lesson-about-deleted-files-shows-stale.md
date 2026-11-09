---
Title: Lessons carry a Path trigger and a lesson about deleted files shows stale
Status: done
Blocked by: 01
---

## What to build

The spec's "The `paths` field" and "Staleness", plus the `/seed remember` half of "The Lesson sweep and `/seed remember`" (user stories 22, 24, 25, 28): a lesson can name its files, and a lesson whose files are gone says so.

What the spec does not say:

- **The glob matcher moves first, as its own commit.** `globToRegExp` lives in the structure gate today; both features import it from its new home, and the structure gate's tests stay green unchanged.
- **The `stale` marker needs the tracked-file list once per read,** not once per lesson: one `git ls-files` feeds the catalog and `seed.mjs lessons`.

## Acceptance criteria

- [x] The glob matcher lives where the structure gate and the memory feature both import it; the structure gate's behaviour is unchanged.
- [x] `seed.mjs validate-memory` and `seed.mjs remember` accept `paths` on a lesson or `supersede` as an array of non-empty strings, refuse any other shape, and refuse `paths` on a `tombstone`; the guardrail scans it.
- [x] A supersede with `paths` sets the live lesson's trigger; one without keeps the original's; an empty array clears it.
- [x] A lesson whose `paths` match no tracked file carries `stale` after its label in the catalog and in `seed.mjs lessons`; a lesson without `paths` never does.
- [x] `seed.mjs lesson <id8>` prints the lesson's `paths`.
- [x] `/seed remember` step 3 lists `paths` and the rule that a lesson whose When names a file sets `paths` to that file or the narrowest glob covering it; a presence test anchors it.
- [x] `docs/memory.md`'s "Schema" section describes `paths` and its inheritance, and the reading section describes `stale`.
- [x] Unit tests cover validation, inheritance along a supersede chain, and staleness against a fixed file list.

## Built

- `.claude/skills/seed/scripts/gate/structure/glob.mjs` — `globToRegExp`, moved out of `structure.mjs` in its own prefactor commit (`7aa0610`), with `glob.test.mjs` beside it. Placement: it stays in the structure gate, which owns it, and the memory feature imports it across features as it already imports `tracker/git.mjs`; the conventions forbid a `lib/` folder.
- `.claude/skills/seed/scripts/memory/paths.mjs` — the Path trigger's pure functions: `matchesPaths` (for #03), `isStale`, and `markStale`, which lists the tree only when some lesson has `paths` and marks nothing stale when the tree cannot be listed, so the catalog still arrives. Test beside it.
- `log-validation.mjs`'s `validateRecordSchema` checks `paths`; `seed.mjs remember` passes the field through unchanged, and `guardrailScanText` already scans every field but `id`.
- `digest.mjs`'s entries carry `paths`, taken from the newest record on the supersede chain that sets the field.
- `tracker/git.mjs` gains `trackedFiles` (`git ls-files -z`), read by the catalog hook, `seed.mjs lesson`, and `seed.mjs lessons`.
- The stale marker sits inside the label's brackets, `[gotcha 01234567 stale]`, in the catalog, the full lesson, and `seed.mjs lessons`; the full lesson prints a `paths:` line.
- `/seed remember` step 3 gains the `paths` writing rule and a Fields-table row; `docs/memory.md` describes `paths` under Schema and `stale` under Reading.
- Lesson 0c669153 applied: `trackedFiles` passes `maxBuffer: 1 << 28`. No test feeds it more than 1 MB, since crossing that takes some 20,000 tracked paths.
- Lesson b431008e applied: `glob.mjs`, `glob.test.mjs`, `paths.mjs`, and `paths.test.mjs` were intent-added before the suite ran.

## Trackbacks

- The first `paths` writing rule used `.claude/hooks/**` as its example glob, and `bin/sync.integration.test.mjs`'s "a --pi-only install names no .claude path in any file" failed on the copied `remember.md`; the example became `src/hooks/**`.
