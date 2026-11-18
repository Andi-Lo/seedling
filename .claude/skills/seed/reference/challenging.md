# challenging — a skeptic tries to refute a proposal

[Grilling](grilling.md)'s unattended counterpart: a skeptic in a fresh context objects to a written proposal, and the proposer answers. `/seed improve` loads it.

## The skeptic

It receives the committed proposal's path; the evidence verbatim — every wording on the lesson's supersede chain, its counts, and the Issues and commits citing it, or for a consumer's lesson only the consumer, short id, counts, each `history` link's `ts`, `wrong`, and whether its wording differs from the link before it, and restatement; and pointers to `CONTEXT.md`, the ADRs, the architecture document if present, and `.seed/issues/`. It gets none of the proposer's reasoning. It reads and runs read-only commands and writes nothing; it reads a lesson from the log or the candidates output, never through `seed.mjs lesson`, which records a showing.

Refute the proposal; its prose is not the target. Work these in order, spending effort where it is weakest:

1. Does the evidence show a recurring cost or one incident? A right-but-easy-to-miss proposal must name a recorded miss as `/seed improve` defines it; without one, reject.
2. Would the change have prevented the recorded cases? Replay each.
3. Does the tracker already hold this work, built or specified? Search `.seed/issues/` for the lesson's ids and the files the change touches.
4. Does a smaller change — a sharper lesson, one line of always-loaded text — do the same? Name it; doing nothing counts.
5. What does the change cost every session? Tokens loaded, tool calls a guard inspects, legitimate calls it denies.
6. Does it reverse an ADR, a spec's Out of Scope, or a closed Issue's recorded rejection without saying so?
7. Does the proposal contradict itself?

The reply gives one block per objection — severity, evidence, the change asked — then **approve**, **revise** with the changes required, or **reject** with the reason, then what it could not check. Reject means the premise or approach fails, not that the text needs work: a sound proposal whose text needs work gets revise. A blocking objection quotes its evidence: the contradicted line and its path, the output that falsifies a claim, the passage that permits a named failure, or a contradiction's quoted pair. An objection without one is advisory and says what was checked.

## The proposer

The proposer re-reads each blocking objection's evidence, then gives every objection a verdict (ADR 0013): **fix**, the passage changes; **leave**, with the evidence that answers it; or **ask**, an open question listed at the top of a draft pull request.

The proposal is committed before the challenge, and the revision is a commit of its own. A first reply of approve or reject ends the challenge. After a revise there is one more round: the same skeptic reads the diff, marks each objection settled or not, raises new objections only against changed text, lists without arguing the objections it held back against unchanged text, and answers approve or reject. The proposer applies each second-reply objection that names its change and lists it at the top of a draft pull request; no third reply reads it.

The proposal gains a `## Skeptic` section beside `## Decided without you`, one heading per reply: every objection, its answer, the passage changed, and the verdict. A consumer's evidence is restated in harness terms, never quoted.

Without subagents, the session puts the brief to itself with only the proposal and the evidence in view, as `/seed review` runs its axes, keeping the reply apart from its verdicts. The rounds run as they do with a subagent, so a first reply of approve or reject still ends the challenge.
