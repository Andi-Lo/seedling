# Every review finding gets a verdict

A review gives every **Finding** one verdict — fix, leave, ask, or issue — and a Batch applies
every fix verdict before it lands. Decided 2026-11-02 while grilling the `review-verdicts` spec.

[ADR 0012](0012-work-and-review-per-batch-not-per-ticket.md)'s dated note made advisory findings
"listed and never acted on automatically". Most findings land advisory: every smell in the
baseline, every Correctness suspicion without a reproducer, every blocking candidate a skeptic
refutes. So most of what four axes found reached the user as an unweighed list, judged by the one
reader without the Batch's context, and a real shortcoming that missed the evidence bar was
dropped by default.

## The rule

- **Severity stays; the verdict is a second label.** Severity says whether a Finding can stop the
  landing. The verdict says what happens to it.
- **The axes propose, the reviewing session decides.** Each axis attaches a proposed change to
  every Finding. The session that runs the review gives the verdicts, because only it holds the
  spec's area, the ledger, and every axis's findings at once.
- **The default is fix.** A Finding the Batch caused, whose change stays inside the spec's area
  and interface, is fixed. Leave needs evidence: a false positive cites the line that handles it,
  a conflict quotes the rule the fix would break, a superseded Finding names the fix that settles
  it. Only a baseline smell may be left as not worth it, with the cost named. A design choice the
  spec leaves open is an ask; a pre-existing problem is an issue, through the findings fork.
- **One skeptic challenges every leave,** in every review, standalone included.
- **A Batch applies the fixes.** A behaviour-changing fix goes through `/seed fix`; a
  behaviour-preserving one — the existing tests pass with their assertions unchanged — is its own
  commit with the originating Issue's trailer. A fix that cannot be completed becomes an ask; only
  a blocking Finding's failed fix halts the Batch.
- **Open asks land as a draft PR,** listed at the top of its description, when the start gate
  said land.

## Considered Options

- **Promote more findings to blocking** — rejected. It forces a failing test onto renames and
  turns judgement calls into landing stops, and blocking would stop meaning "proven".
- **A committed review record checked by a script** — rejected. It is a second tracker format,
  the shape ADR 0012 rejected for `progress.jsonl`, and a guarantee that holds only where the
  script runs ([ADR 0007](0007-a-rule-that-must-hold-everywhere-lives-in-text.md)).
- **The user rules on every advisory after the review** — rejected. It adds a stop to every Batch
  with a Finding, against the start gate's one check-in and the unattended runs it exists for.
- **Propose fixes and wait for approval** — rejected for the same reason. A fix is its own commit,
  so the user vetoes it with a revert rather than approving it in advance.
- **Re-review the fix commits** — rejected. Fixes are small and named before they are made, and
  the gate runs on each; a second round doubles the review for single hunks.

## Consequences

- `review.md` gains a verdict step after the skeptics, and its report gives every Finding its
  verdict. `implement.md` applies fix verdicts before the Lesson sweep, and its end report shows
  one line per Finding. `spike.md` answers its asks in `## Decided without you`.
- `/seed fix` keeps its workflow and gains no mode. Its guardrail stop returns to the Batch
  review, which decides whether it halts.
- A Batch PR now carries commits nobody asked for by name: each is one Finding's fix, linked from
  the end report.
- **Narrowed (2026-12-03):** a Batch routes a fix by whether it changes behaviour, never by the
  finding's severity. `/seed fix` takes a behaviour-changing fix, blocking or advisory. Every other
  fix, blocking or advisory, lands in one commit per originating Issue that lists each finding it
  fixes and writes no `Trackbacks:` line, so a run of comment findings hands the Lesson sweep no
  Trackback. This replaces "each is one Finding's fix" above for those fixes.
