---
Title: Feature-less memory entries are write-reachable but read-unreachable
Status: done
Blocked by: none
---

## What to build

The write path and the read path disagree about whether `feature` is optional, and a lesson can
fall through the gap.

- **Write**: `feature` is optional on lesson records. `seed-memory-validate.mjs` type-checks it
  only when present (`record.feature !== undefined && typeof record.feature !== 'string'`), so
  `seed:remember` accepts an entry with no `feature` at all — guardrail passes, schema passes,
  the `Stop` gate passes, the line lands in the log.
- **Read**: `buildDigest` filters on `record.feature !== feature` (exact match), so an entry with
  no `feature` is excluded from **every** feature's digest. `seed:start` is the only automatic
  read surface and there is no query skill, so that entry can never surface anywhere.

Result: a lesson someone judged worth keeping is written, validated, committed, merged — and
silently unreachable forever. Both halves are individually documented as intentional
(`docs/agents/memory.md`, "Schema" and "Reading: the `seed:start` digest"), but nothing enforces
the invariant the read path assumes, so the failure is silent rather than refused.

### Resolution

Settled by grilling — see `CONTEXT.md`'s **Repo-global lesson**. Neither of the two candidates
this ticket opened with wins outright: requiring `feature` outright forecloses a real class of
lesson, and treating silence as "global" can't tell a deliberate cross-cutting lesson from a
forgotten field. So:

1. **`feature` becomes required on lesson records.** `seed-memory-validate.mjs` rejects a lesson
   with no `feature`; `seed:remember` refuses the write before anything touches disk. Control
   records (`supersede`/`tombstone`) are unaffected — they carry `supersedes` instead and were
   never in the digest's lesson filter.
2. **`feature: "*"` means repo-global** — surfaced in every digest, rendered so a reader can see
   it isn't from the claimed feature. `*` can't collide with a real slug: it isn't a legal
   directory name, so no `.seed/issues/<slug>/` can ever be named that.
3. **The bar for `*` lives in `/remember`, not in the script.** Would this lesson still be true in
   a repo that never had this feature? A Windows newline trap passes; a quirk of one module's API
   does not. The skill also has to answer the case it currently ignores — no claimed ticket
   (post-close `/fix`, ad-hoc work, the grill/spec front half): name the feature whose area the
   work touched, falling back to the `fixes` catch-all `/fix` already established. `*` is never
   the "I don't know" default.
4. **The reader stays tolerant of untagged lines.** `buildDigest` treats a lesson with no
   `feature` the same as `*`. Those can only be pre-change entries, hand-edits, or another tool's
   writes — the write path refuses new ones, so the set is frozen and can only shrink. This is
   what keeps the silent-loss failure dead for lines that already exist, including in consumer
   repos that turned memory on before this change.

Why the read path is lenient where the write path is strict: refusing on write is a loud, fixable
error at the moment the author is present to fix it. Refusing on read is silence, months later,
with nobody watching. The asymmetry is the point.

Related: the digest is only reachable through `seed:start`, so `/fix` post-close, ad-hoc work,
and the grill → `/to-spec` → `/to-tickets` front half never see prior lessons at all, and the
first ticket of any new feature has a structurally empty digest. That's a separate design
question about read surfaces, not this ticket — noted here so whoever picks it up knows it sits
next door.

## Acceptance criteria

- [x] `seed-memory-validate.mjs` rejects a lesson record with no `feature`, with a reason naming
      the field; control records still validate without one.
- [x] `seed:remember` refuses such an entry before appending — nothing reaches the log.
- [x] `buildDigest` includes a lesson tagged `feature: "*"` in every feature's digest, and
      `formatDigest` renders it so it is distinguishable from an entry of the claimed feature.
- [x] `buildDigest` includes a lesson with no `feature` field in every feature's digest, on the
      same footing as `*` — an entry the write path once accepted is reachable.
- [x] Tests in `seed-memory-validate.test.mjs` and `seed-memory-digest.test.mjs` cover the first,
      third, and fourth of the above. The second is the `seed-remember.mjs` shim, which the spec's
      "Testing Decisions" exempts from unit tests — verified by running it instead: a feature-less
      entry exits 1 and leaves the log untouched.
- [x] `skills/remember/SKILL.md`'s field table marks `feature` required, documents `*` with the
      "true in a repo that never had this feature?" test, and answers the no-claimed-ticket case.
- [x] `docs/agents/memory.md` updated so "Schema" and "Reading" describe one rule, not two.
- [x] `CLAUDE.md` and `CONTEXT.md` checked rather than assumed. `CONTEXT.md` needed nothing beyond
      the **Repo-global lesson** term already added; `CLAUDE.md` did need a change — its one-line
      pointer still called the digest "feature-filtered", which this ticket makes incomplete.
