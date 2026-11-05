# A lesson earns its place by being applied

A memory lesson is a rule an agent can follow: When / Do / Check / Because. An agent that follows
one leaves an applied line, `Lesson <id8> applied: <evidence>`, and `seed.mjs lessons` counts those
lines per lesson. A Trackback that matches a lesson in scope is a missed lesson, and the Lesson
sweep sharpens it. Decided 2026-11-05 while building the `lesson-curation` spec.

The memory log only grew, and nobody could tell whether a lesson helped. The lesson-curation spec
planned for a lesson to earn its place by evidence: a sweep record of the lessons applied and
missed, a cap of 20 per feature and 10 repo-global, and retirement of the weakest. Before building
it, its Issue 01 measured the released log against memory turned off, replaying two known misses in
fresh sessions. Every valid run avoided its pitfall with the log and without it, so the evaluation
could not tell a better log from a worse one, and seedling's and velato's logs sat under both caps.

## Considered Options

- **The full curation: sweep records, caps, weakest-first retirement, Curate** — deferred. It
  solves a crowded digest no log has yet, and it rests on applied lines, the least proven part.
- **A read counter on every digest print** — rejected. Every claim prints every lesson in scope,
  so the count measures claims per feature, not lessons; writing on read also churns a shared,
  union-merged file.
- **Applied lines, counted from what is already committed** — chosen. They are written only when
  a lesson changed the work, they live in Built sections and fix commit bodies, and counting them
  needs no new record and no write.

## Consequences

- `seed.mjs remember` refuses a lesson without the shape; `/seed remember` step 3 holds the
  writing rules. Lines committed before the shape existed stay valid.
- The digest prints one line per lesson with its short id. Its size anchors and condense hint,
  which [ADR 0005](0005-agent-memory-is-self-contained.md) describes, are gone.
- `seed.mjs lessons` lists never-applied lessons first: the tombstone candidates. When it shows a
  scope crowding its digest, the deferred cap returns as its own design.
- The count is only as good as agents' habit of writing applied lines; the Check part of the
  shape makes a lesson easier to cite.
