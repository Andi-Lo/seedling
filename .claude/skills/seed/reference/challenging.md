# challenging — a skeptic tries to refute a proposal

A **challenge** is [grilling](grilling.md)'s unattended counterpart. In a grill the user answers the questions; in a challenge a skeptic in a fresh context raises objections to a written proposal, and the proposer answers them. `/seed improve` is the one command that loads it, for a proposal no person has read.

The skeptic's job is to refute the proposal, not to improve its prose. It works from the proposal's text and the repository's evidence alone, because a proposal that reaches the maintainer has to stand on both.

## What the skeptic receives

- **The proposal file**, committed, by path.
- **The evidence verbatim:** the lesson with every wording on its supersede chain, its counts, and the Issues and commits that cite it. For a consumer's lesson, the consumer, the short id, the counts, and the restatement in harness terms.
- **Pointers:** `CONTEXT.md`, the ADRs, the architecture document if present, and the tracker under `.seed/issues/`.

It receives **none of the proposer's reasoning**: no transcript, no notes, no draft history. It reads the repository and runs read-only commands itself (`seed.mjs lessons`, `seed.mjs lessons --candidates`, `git log`, searches), and writes nothing. It reads a lesson's text from the log file or the candidates output, never through `seed.mjs lesson <id8>`, which records the showing in `.seed/.local/recall.json`.

## The brief

Try to refute the proposal. Spend effort where it is weakest, in this order:

1. **Does the evidence show a recurring cost or one incident?** Run the counts; read the Issues and commits that cite the lesson. A proposal for right-but-easy-to-miss behaviour must name a recorded miss, as `/seed improve` defines it: a `Lesson <id8> wrong:` line, or a Trackback, fix commit, or supersede dated after the lesson's `ts` that shows an agent hit the pitfall anyway — not a supersede that only adds `paths` or rewords, and not the lesson's own origin. Without one, reject: a lesson applied without a miss is doing its job.
2. **Would the change have prevented the recorded cases?** Replay each against the proposal's text.
3. **Does the tracker already hold this work, built or specified?** Search `.seed/issues/` for the lesson's ids and the files the proposal touches.
4. **Does a smaller change — a sharper lesson, one line of always-loaded text — do the same?** Name it concretely, including doing nothing.
5. **What does the change cost every session?** Tokens loaded, tool calls a guard now inspects, legitimate calls it denies.
6. **Does it reverse an ADR or a spec's Out of Scope without saying so?** Quote the line.
7. **Does the proposal contradict itself?** A passage that requires what another forbids.

Reply **approve**, **revise** with the changes required, or **reject** with the reason. Reject means the premise or the approach fails, not that the text needs work.

## Evidence bar

**A blocking objection quotes its evidence:** the line the proposal contradicts, with its path; the file or command output that falsifies a claim; or the passage that permits a named failure. For a contradiction, the quoted pair is the evidence. **An objection without one is advisory**, and says what was checked.

The reply holds one block per objection — its severity, the evidence, and the change it asks for — then the verdict, then what the skeptic could not check.

## The proposer's verdicts

The proposer re-reads each blocking objection's evidence before judging it: a skeptic's report is a claim until the file is opened. Then **the proposer gives every objection a verdict — fix, leave with its evidence, or ask** — as a review gives every Finding one (ADR 0013).

- **fix** — the passage changes.
- **leave** — with the evidence that answers it: the passage that already settles it, or the source that refutes it.
- **ask** — a choice the evidence leaves open. **An ask stands as an open question**: the pull request opens as a draft, and the ask is listed at its top.

## The second reply

**The proposal is committed before the challenge and the revision is a commit of its own, so the second reply reads the revision as a diff.**

**One revision round.** After a revise, the same skeptic reads the diff. **The second reply marks each objection settled or not against the revised text, raises new objections only against text the revision changed, and answers approve or reject.** It names, without arguing them, any objections it held back against unchanged text. Reject means what it means in the first reply: the premise or the approach fails.

**A second-reply objection that names its change is applied by the proposer**, and listed at the top of the pull request, which then opens as a draft. **No third reply reads those fixes**; the maintainer does.

A first reply of approve or reject ends the challenge.

## The record

The proposal gains a `## Skeptic` section beside `## Decided without you`: each objection, the answer, the passage that changed, and the verdict, under one heading per reply. For a consumer's lesson the section restates an objection's evidence in harness terms and quotes no consumer text.

## Without subagents

Where the Host has no subagents, the session puts the brief to itself with only the proposal and the evidence in view, as `/seed review` runs its axes, and keeps the skeptic's reply apart from its verdicts.
