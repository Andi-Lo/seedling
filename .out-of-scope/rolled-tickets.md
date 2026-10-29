# Rolled tickets

Seedling writes every ticket in full when a spec is cut into tickets. It does not publish later
tickets as titles and leave their bodies to the session that claims them.

## Why this is out of scope

A ticket works as a yardstick because it is written apart from the build: before any code exists,
with the whole spec in view, and approved by the user. The review's Spec axis holds the code to
it. A body written at claim time is the implementing agent writing its own acceptance criteria
just before it builds. The review would then check the agent's work against the agent's own
words, and the user would approve only titles.

Writing every ticket together also lets the tickets be designed as a whole: shared modules,
ordering, one abstraction instead of several. Capable models plan this well up front. Bodies
written one at a time optimise each ticket on its own.

What changes mid-Batch is mostly what running code reveals and what the user thinks once they try
the result. Rolled bodies help little with the first and not at all with the second. The workflow
already covers both:

- the agent stops and asks when a decision appears mid-build;
- the Batch review and `/seed fix` correct work after a ticket closes;
- putting the riskiest ticket first brings the biggest surprise forward;
- work with real uncertainty takes a `/seed spike` or `/seed prototype` before its tickets are cut.

A lighter variant, checking each ticket's criteria against the earlier Built sections when it is
claimed, is out of scope for a related reason. Tickets are not always built in one run, so a
ticket claimed weeks later would have to reconstruct every ticket before it, and that cost lands
on every claim while stale criteria are rare.

## Prior requests

- `.seed/issues/lean-pipeline/issues/02-tickets-roll-titles-at-cut-and-bodies-at-claim.md` —
  "Tickets roll, titles at cut and bodies at claim" (lean-pipeline D6)
