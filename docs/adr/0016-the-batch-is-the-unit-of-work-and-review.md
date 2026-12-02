# The Batch is the unit of work and review

One session works a **Batch** — the Issues one worktree's branch carries to one PR — and one
review over the whole diff runs before the PR. Decided 2026-10-27 while grilling the
`batch-workflow` change, first recorded in
[ADR 0012](0012-work-and-review-per-batch-not-per-ticket.md); this record keeps the decisions that
still hold and leaves the workflow's mechanics to the Skill that runs it.

The per-Issue workflow encoded a weaker model's limits: a fresh session per Issue to stay inside a
~150k-token "smart zone", and `/orchestrate` handing every Issue to a cold subagent with a prose
handoff packet. A model with a 1M-token window that delegates on its own pays for that design
without needing it. An audit of `/orchestrate` found the spec read roughly 2N+1 times for N
Issues, no look at any Issue's diff between closes, and a consumer feature shipped green with
every file in a generic `lib/`.

## The rule

- **The Batch is the unit of work.** One session claims, builds, and closes each Issue in
  dependency order, one claim at a time. `/orchestrate` folds into `/seed implement`.
- **One review per Batch,** over the whole diff before the PR, and its findings are fixed inside
  the Batch. [ADR 0013](0013-every-review-finding-gets-a-verdict.md) says how findings are judged;
  `review.md` says which axes run.
- **The ledger is the committed Built sections,** plus the later commits carrying each Issue's
  `Ticket:` trailer. It survives compaction and a new session because it is committed with the
  work.
- **Architecture lives in conventions, checked mechanically.** The spec names the feature's area
  and interface; the architecture document states how folders group their files; a structural
  check warns at every close, and an unresolved warning blocks landing.
- **A Spike builds an idea unattended** on its own branch, to be judged by its result: kept as a
  PR or deleted whole.

How a Batch runs — the start gate, stop conditions, re-planning, delegation, landing — lives in
`implement.md` and `spike.md`.

## Considered Options

- **Keep a fresh session per Issue** — rejected. Context capacity was its reason, and it no longer
  binds. It costs a context rebuild per Issue and fragments design across agents that each see one
  slice.
- **Rebuild `/orchestrate` as a separate, leaner skill** — rejected. Fanning out agents is native to
  the harness; what `/orchestrate` carried that the harness does not is the Batch's rules, and
  those belong in `/seed implement`, which every Batch already runs.
- **Review each Issue as well** — rejected. Ticked acceptance criteria cover the mechanical part; a
  semantic read of one Issue repeats work the Batch review does with more context.
- **A module map in the spec** — rejected. It predicts structure before the code exists, goes stale
  by the second Issue, and stops at the folder level, so a flat dump inside a module still passes.
- **A ledger file beside the Issues** (`progress.jsonl`) — rejected. It adds a second format to the
  tracker and splits one Issue's story across two files.
- **Plan an idea unattended and build it** (`/orchestrate`'s idea mode) — reshaped into the Spike.
  Planning unattended skips the grill, so it is acceptable only when the result is judged instead,
  on a branch that can be thrown away.

## Consequences

- **Narrowed (2026-12-02):** in a Batch review of an Effort, the Architecture axis judges the
  Effort's whole history, from the parent of its first `Ticket:` commit, while Correctness and
  Standards keep the merge-base. Modules an earlier Batch created sit before a later Batch's
  merge-base, so no Batch review would judge them again. One review per Batch still holds: a
  separate Feature-level pass would re-read the Batch's diff, which the wider range already
  contains. An Area keeps the merge-base, since its Issues build no single design. Decided in
  harness-hardening Issue 69.
