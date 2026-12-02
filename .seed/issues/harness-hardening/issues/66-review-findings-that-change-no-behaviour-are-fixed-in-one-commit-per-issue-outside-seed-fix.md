---
Title: Review findings that change no behaviour are fixed in one commit per Issue, outside /seed fix
Status: ready-for-agent
Blocked by: none
---

## What to build

After a Batch review, `implement` routes each finding by severity: every **blocking** finding goes through `/seed fix`, one invocation each, and each commit records a `Trackbacks:` line. `/seed fix` exists for defects: it reproduces a symptom, traces a root cause and writes a failing test before any change. A restating comment, a boolean named without `is`/`has`/`can`, or a file in the wrong folder has no symptom, no root cause beyond the finding itself, and no test to write, so the ritual adds a round of work and a commit per finding and proves nothing.

The Trackback each of those commits writes then feeds the Lesson sweep, which judges every Trackback since the merge-base. In the consumer project easy-crit, a Batch with several comment findings handed the sweep several Trackbacks on one subject, and the sweep sharpened the same comment lesson again: it reached 14 versions while the review's hard block was the only thing that changed what landed. 41 of easy-crit's comment commits since 2026-11-01 carry such a line; a typical one deletes a single comment line.

Route a finding by whether its fix changes behaviour, not by its severity. The test for "changes behaviour" is the one `implement` already uses for advisory fix verdicts: a fix whose existing tests pass with their assertions unchanged changes no behaviour.

- **A finding whose fix changes behaviour** goes through `/seed fix` as today, blocking or advisory. Every Correctness finding is one; so is any fix that needs a test assertion changed.
- **Every other fix verdict, blocking or advisory,** is applied in bulk: one plain commit per originating Issue, carrying that Issue's `Ticket:` trailer and a body that lists each finding it fixes, in Built terms. One commit per Issue, not per Batch, because a `Ticket:` trailer names one Issue.
- **A bulk commit writes no `Trackbacks:` line.** The review's end report already lists every finding with its verdict and commit, so the record stays; the Lesson sweep gets no Trackback to turn into a lesson. The review keeps its blocking severity: the finding still has to be fixed before the Batch lands.
- **A bulk commit that fails the gate** is fixed in place; a finding whose fix turns out to need an assertion changed leaves the bulk commit and goes to `/seed fix`. The existing "discard a plain fix that fails the gate twice" rule applies to the finding, not to the whole commit.

Ordering trap: the presence tests pin `implement`'s current wording ("one commit per finding", "changes behaviour goes through `/seed fix`"). Change them with the doc, in the same commit, and run the presence tests and the sync test before committing, as lesson cdf984a6 says.

Out of scope: the review's severities and its Standards rules stay as they are. Retiring easy-crit's comment lesson belongs to easy-crit's own Lesson sweep once this ships.

## Acceptance criteria

- [ ] `implement`'s review steps route a finding to `/seed fix` when its fix changes behaviour, by the existing assertions-unchanged test, and only then; severity no longer decides the route.
- [ ] `implement` says every fix verdict that changes no behaviour, blocking or advisory, lands in one plain commit per originating Issue, with that Issue's `Ticket:` trailer and a body listing each finding fixed.
- [ ] `implement` says a bulk commit writes no `Trackbacks:` line, and the end report still lists each such finding with its verdict and the commit that fixed it.
- [ ] `implement` says what happens when a bulk commit fails the gate, and when one of its findings turns out to need an assertion changed.
- [ ] `fix` no longer implies every blocking review finding reaches it; its review-called path covers only findings whose fix changes behaviour.
- [ ] The Lesson sweep's gather step and `memory.md`'s Trackback description stay true: a Trackback comes from an Issue's `## Trackbacks` section or a `/seed fix` commit, never from a bulk commit.
- [ ] The presence tests that pin the old routing are updated to the new wording, and the presence tests and the sync test pass.
