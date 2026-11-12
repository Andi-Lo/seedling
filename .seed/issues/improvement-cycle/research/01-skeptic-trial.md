# Skeptic trial: one challenge of this Feature's own draft

One run of the challenge stage, on 2026-11-12, against the draft of `../spec.md` as `/seed explore` wrote it: a first reply, a revision, and a second reply. It is one run on one proposal: it shows what a skeptic can find and what its brief needs, and nothing about variance.

## Setup

| Role         | Agent                                 | Tool uses | Tokens | Time   |
| ------------ | ------------------------------------- | --------- | ------ | ------ |
| Proposer     | `/seed explore`'s background agent    | 71        | 310k   | 14 min |
| First reply  | a fresh general-purpose subagent      | 33        | 210k   | 7 min  |
| Verdicts     | the session that started both of them | 7         | —      | —      |
| Second reply | the same skeptic, resumed             | 4         | 32k    | 3 min  |

- **The skeptic's inputs:** the draft's path, the request verbatim, and pointers to the glossary, the ADRs, the command references, the earlier specs, the `seed.mjs lessons` command, and the consumer checkouts. It received none of the proposer's reasoning and none of the parent session's.
- **Five lenses:** Premise, Grounding, Conflict, Smaller answer, Unattended failure. The last was written for this proposal, with five named scenarios.
- **Evidence bar:** a blocking finding quotes what it rests on; anything else is advisory.
- **Reply:** at most twelve findings, a line per Open Question, a verdict, what it could not check, and three lines about the brief itself.
- **Limits:** read-only. `git status` after the run shows this Feature's folder and nothing else.

The first brief as sent closes this file.

## Result of the first reply

| Lens               | Blocking | Advisory |
| ------------------ | -------- | -------- |
| Unattended failure | 5        | 1        |
| Premise            | 1        | 0        |
| Grounding          | 1        | 0        |
| Conflict           | 1        | 0        |
| Smaller answer     | 0        | 3        |

- **Verdict:** revise.
- **Open Questions:** of four, one settled by the request, one half settled by a command's output, two real.
- **Proposer's verdicts:** eleven fixes and two asks across twelve findings, one finding taking both. No leave.
- **Evidence re-checked before judging:** `harness-hardening/59` reads as quoted; `spike-presence.test.mjs` asserts the two Spike rules; `bash-file-write-guard` names 1db2d5e8; 11 of easy-crit's 22 supersedes carry one minute's timestamp; `fixes/10` and `fixes/11` landed on one day; the tracker holds 13 `ready-for-agent` and 10 `needs-triage` Issues. Every claim held.

The findings and their verdicts are under "Findings and verdicts" below.

## What the first reply shows

1. **The request, verbatim, is the strongest input.** Two results came from holding the draft against the user's words: an Open Question the request had already answered, and the setup question served by one README mention. The proposer and the parent session had both carried "build, or stop at the spec" as open. In the cycle the equivalent input is the lesson and every wording on its chain.
2. **The replay question found the most important objection.** "Would the mechanism have found the improvements made by hand?" sent the skeptic to run the counts and date the one defect precedent, which showed the ranking would have listed it two months late. The cycle's form of the question is "Would the change have prevented the recorded cases?" It goes first in the brief.
3. **A lens written for the proposal out-produced the generic ones.** Unattended failure, with its five scenarios, gave five of eight blocking findings; each generic lens gave one. The proposer cannot be trusted to pick its own scenarios, so the lens comes from a catalogue keyed by what the proposal touches: a hook (what does each tool call now cost, which legitimate call does it deny), always-loaded text (which agent reads it, at what moment), an unattended run (the five scenarios here).
4. **The skeptic needs the repository, not only the proposal and its evidence.** Two blocking findings rest on files the proposer never knew: `harness-hardening/59` and the open `bash-file-write-guard` Feature. Isolation from the proposer's reasoning is the point; isolation from the tracker would have hidden both.
5. **Grounding is half a lens.** Nearly every count, path and citation checked out, as the skeptic reported. The useful half is "what already exists or is already specified", which found #59. Named Prior work, it asks the tracker directly.
6. **The evidence bar makes the proposer's check cheap.** Every blocking finding named a path or a command, so six claims were re-checked with seven tool calls. `/seed review` step 7's "re-read before judging" carries over unchanged: a skeptic's report is a claim until the proposer has opened the file.
7. **An internal contradiction needs its own evidence kind.** The skeptic asked whether a draft that both requires and forbids one thing is blocking. It is: the quoted pair is the evidence.
8. **The cap bound.** Twelve findings were allowed and twelve came back, so what the skeptic dropped is unknown. A cap on advisory findings alone, or a count of what was cut, removes the doubt.
9. **Judging the Open Questions paid for itself.** One line per question removed one and reframed two.
10. **Default-fix held.** No finding was left, so the leave-challenge of ADR 0013 never ran.
11. **The cost fits a spec, not a guard.** The skeptic cost two thirds of the draft. That is proportionate for a change to how every consumer's work lands, and too much for one lesson becoming one check, where `/seed review`'s skeptics answer `stands` or `refuted` in a sentence.

## The second reply

The proposer applied eleven fixes and moved two findings to Open Questions. The same skeptic, resumed, was asked to mark each of its findings settled or not, to raise new objections only against text the revision had changed, to count what it held back, and to answer approve or reject, the spec's rule at that point.

- **Its findings:** ten settled, two right as asks. All four Open Questions real.
- **New objections:** two blocking, three advisory, all against revised text.
- **Held back:** four objections to unchanged text, named and not argued.
- **Verdict:** reject. Asked what it would answer with a third option: revise, since "both new faults are two-sentence text fixes inside an approach I now think is sound".

12. **The revision is where new faults enter.** Eleven fixes brought two blocking faults, both in the proposer's own wording: a skip rule wider than its purpose, and a use of `harness-hardening/59` that #59's Out of Scope forbids. A challenge with one reply would have passed both.
13. **Approve-or-reject is the wrong pair for the second reply.** It rejected a draft its own skeptic called one small round from approvable. Reject keeps the meaning it has in the first reply, the premise or the approach fails. An objection that names its change is applied and listed at the top of a draft pull request, where the maintainer reads it. ADR 0013 made the same call for review fixes: small, named before they are made, and not reviewed again.
14. **The proposer's re-check corrects the skeptic too.** For the skip rule the skeptic proposed "skip only when the naming Issue is non-terminal, outside a verdict line". `agent-memory/22` is non-terminal and names lesson 012c3b93's chain as a specimen of an overlong entry, so that rule would still have skipped a lesson nobody plans to retire. The skeptic's evidence held and its remedy did not. A name in the tracker is not a mechanical signal; the proposal reads the Issue.
15. **The second reply needs a diff.** The skeptic rebuilt "what changed" from its memory of the first draft. The proposal is committed before the challenge and the revision is a commit of its own, and the `## Skeptic` section names the passage each fix changed.
16. **Resuming the same skeptic is cheap, and anchored.** The second reply cost 32k tokens against 210k for the first. The skeptic named the price itself: it tested the fixes to its own findings hardest and was "readier to call my own finding settled than a fresh reader would be".
17. **"Held back" bounds the round and keeps the remainder in view.** Without the instruction a second reply reopens the whole draft; with it, four objections surfaced as a list for the maintainer. They also show that the first reply's cap of twelve cut real objections.
18. **A finding answered with a fix and an ask needs two lines in the second reply,** one per part. The skeptic asked for that rule.

## What the run does not show

- **Whether the fixes to the second reply hold.** No reply has read them; under finding 13 the maintainer does.
- **A fresh skeptic on the revised draft.** It would cost a first reply again and would not be anchored.
- **Whether the skeptic can answer approve, or reject a proposal whose approach fails.** This run gave "revise" and a forced "reject". A skeptic that never approves carries no signal, so the evaluation needs a proposal known to be sound and one known to be wrong.
- **Variance.** The same brief on the same draft may return different findings.
- **The inline form** for a Host without subagents.
- **Cost of the proposal itself.** The trial's brief folded cost into Smaller answer, and no finding asked what a daily run spends in tokens. The spec's brief asks "What does the change cost every session?" as its own question.

## A setup these results support

- **A method, not a step inside one command.** `challenging` sits beside `grilling` in the router's Methods table as its unattended counterpart: in a grill the user answers the questions, in a challenge a skeptic raises objections and the proposer answers them. `/seed improve` loads it; `/seed spike` and `/seed explore` plan without a person too.
- **Inputs.** The proposal's path, the originating evidence verbatim, pointers to the glossary, the ADRs, the architecture document and the tracker. Read-only access to the repository and its commands. None of the proposer's reasoning.
- **Questions, in this order.** Replay: would the change have prevented the recorded cases? Prior work: does the tracker hold this already, built or specified? Conflict: which written rule does it reverse without saying so? Smaller answer: what cheaper change does the same, including none? Cost: what does every session pay? Contradiction: does the proposal require and forbid one thing? Then one risk lens from the catalogue.
- **Evidence bar and reply.** Blocking findings quote their evidence; advisory findings say what was checked. One block per finding with a proposed change, a line per Open Question, one of three verdicts, and what could not be checked.
- **The proposer decides, after re-reading.** Each objection gets fix, leave with its evidence, or ask (ADR 0013). A leave on a blocking objection goes to a second skeptic. The exchange is recorded in the spec's `## Skeptic` section, with the passage each fix changed.
- **Two replies, then the maintainer.** The proposal is committed, the revision is a second commit, and the same skeptic reads the diff: settled or not per objection, new objections against changed text only, the rest counted as held back. The proposer applies what the second reply names and lists it on a draft pull request. Reject, in either reply, means the approach fails.
- **Three sizes.** The fix route runs none, since its failing test is the proof. A ticket-tier proposal gets the replay and smaller-answer questions and a one-sentence reply. A spec-tier proposal gets the full brief.
- **"About this brief"** stays in evaluation runs only. Three lines returned two missing inputs and one unclear rule.

## Findings and verdicts

One skeptic read this draft in a fresh context, holding the request, the draft, and pointers to the evidence. First reply: **revise**. Second reply: **reject**, under a rule that allowed only approve or reject; the skeptic would have answered revise. Every objection carries the proposer's verdict, and no reply has read the fixes to the second one. Section names in parentheses point into `../spec.md`. The draft carried User Stories and Open Questions then; the spec holds neither now.

### First reply

- blocking · The ranking misses the defect precedent, and the supersede count is mostly rewrite noise → fix: the order drops the chain length and leaves no lesson out (Candidates); ask, settled in the grill: a pitfall recorded in several logs is examined first.
- blocking · `harness-hardening/59` specifies a consumer-to-seedling route the draft did not name → fix: the Problem Statement names it, and seedling's collection reads its reports once it lands.
- blocking · With `land` off the maintainer cannot decline → fix: keep and discard, and a waiting branch stops each run with one line.
- blocking · The branch is no lock, and a squash merge blocks the cycle for good → fix: a lock file taken before examination, and the pull request's state decides whether a branch waits.
- blocking · Seedling's first run would propose `bash-file-write-guard` again → fix: the proposal reads the open Issues that name the lesson and declines a candidate they settle.
- blocking · Pushing contradicts the Spike's presence-tested rule → fix: the ADR names it as the fourth rule it narrows.
- blocking · The cycle could change its own switch and rules → fix: `land` is read from the default branch, and a change to the cycle itself is an ask.
- blocking · The draft both required and forbade quoting consumer text → fix: a consumer's lesson appears as consumer, short id, counts, and restatement only.
- advisory · A skip or a decline exists only in the last message of a session nobody watches → fix: the trigger keeps the run's report.
- advisory · Building is the scarce step, not noticing: 13 Issues wait `ready-for-agent` → ask, settled in the grill: the build half also takes an Issue the maintainer names.
- advisory · Routing by the path a fix could take builds one general pitfall once per consumer → fix: the routing question asks whose pitfall it is.
- advisory · No stage tests that an unattended session can finish → fix: the evaluation's Trigger case.

The skeptic also judged the draft's Open Questions. The request settles "build, or stop at the approved spec": it asks for the approved solution "developed by the agent autonomously", and the Build section states the answer. The grill settled the rest, and the section is gone.

### Second reply

The skeptic marked ten of its twelve objections settled and both asks right as asks, and judged all four Open Questions real. It raised five objections against text the revision had changed:

- blocking · A skip for any lesson a Feature with an open Issue names swallows the lessons that carry evidence, the evaluation's Defect case among them → fix: the skip is gone, and the proposal judges prior work (The proposal). The skeptic's own change, skip on a non-terminal Issue outside a verdict line, would still have skipped 012c3b93 through `agent-memory/22`.
- blocking · A cycle that writes harness reports reverses `harness-hardening/59`'s Out of Scope, and a report it acts on returns every run → fix: the cycle writes no file in a consumer, and a report is named by consumer and file name so the skip rule matches it.
- advisory · With `wrong` ranked first, the Defect case no longer shows where an uncounted lesson sits → fix: the case replays the tree before the lesson had a count.
- advisory · Story 11 promised an uncounted lesson a proposal the mechanics do not give it → fix: the story names the two ways it gets there.
- advisory · The skeptic's quoted evidence can carry consumer text into this section → fix: the section restates it for a consumer's lesson.

It held back four objections to text the revision left alone. The proposer settled each, and no reply has read the fixes:

- the cycle's own Lesson sweeps feed the ranking it reads → fix: the ranking counts what the default branch holds;
- a consumer's lesson may describe a bundle version a later release already fixed → fix: the proposal reads the consumer's bundle version and declines a pitfall a later release fixed;
- `/seed improve` takes a candidates file that nothing shipped produces → fix: the file holds the shipped candidates mode's own output;
- a partial fix may retire a workaround lesson that is still needed → fix: a change that covers part of a lesson supersedes it with the remainder.

## The first brief as sent

````markdown
You are the sceptic for a draft spec. Your job is to try to refute it, not to improve its prose. Another agent wrote the draft; you have none of its reasoning, only what it wrote down, and that is deliberate: a spec has to stand on its own text and the repository's evidence.

Repository: `I:\workspace\seedling` (Windows). It is a harness that ships a `/seed` workflow, a markdown issue tracker and an agent-memory log to consumer projects.

**The draft under challenge:** `.seed/issues/improvement-cycle/spec.md` (uncommitted).

**What the user asked for, verbatim.** The spec exists to serve this and nothing else:

> (the request, quoted in full)

**Where the evidence lives.** Read what you need; nothing is pasted here so that you check sources rather than a summary of them.

- `CONTEXT.md` (glossary), `ARCHITECTURE.md`, `docs/adr/*.md` (decisions), `.claude/rules/seedling.md` (always-loaded rules).
- `.claude/skills/seed/SKILL.md`, `.claude/skills/seed/reference/*.md` (the commands), `.claude/skills/seed/docs/*.md` (harness docs, including `memory.md` and `issue-tracker.md`).
- `.seed/issues/*/spec.md` — earlier specs, including what each put out of scope.
- The memory log and its counts: `node .claude/skills/seed/scripts/seed.mjs lessons` and `node .claude/skills/seed/scripts/seed.mjs lesson <id8>`.
- Sibling consumer checkouts under `I:\workspace` (the draft quotes counts from them). Read-only.

**Challenge the draft through these five lenses.** Spend effort where the draft is weakest, not evenly.

1. **Premise.** Does the repository's own evidence show the problem exists at the size the spec assumes? Run the counts. Would the mechanism the spec proposes have found the improvements that were actually made by hand in the past?
2. **Grounding.** Spot-check the draft's factual claims about code, docs, ADRs and counts. A claim that is false or that you cannot find support for is a finding.
3. **Conflict.** Does the draft contradict an ADR, the glossary, an always-loaded rule, or another spec's Out of Scope, without saying so and without proposing the record that would change it?
4. **Smaller answer.** Is there a materially cheaper design that serves the user's words equally well, including "build less" and "build nothing yet"? Name it concretely. Also the reverse: does the draft leave out something the user's words plainly ask for?
5. **Unattended failure.** The feature runs without a human. Walk through what happens when it runs twice at once, runs every day for a month, proposes a change to its own rules, is wrong about a root cause, or meets a consumer whose lessons hold content that should not leave that repository. Does the spec's text settle each, or leave it to luck?

Also judge each entry under the draft's `## Open Questions`: is it a real judgment call for a human, or something the code already answers?

**Evidence bar.** Label every finding `blocking` or `advisory`.

- `blocking` — the spec should not be approved until this is settled. It needs quoted evidence: the line of an ADR, rule, doc or spec the draft contradicts (with path); or the file, symbol or command output that falsifies a claim; or the sentence of the user's request the draft leaves unserved; or a concrete failure scenario the spec's own text permits, quoting the passage that permits it.
- `advisory` — a doubt, a judgment call, a suspicion you could not ground. Say what you checked.

A finding you cannot support with something you actually read or ran is advisory at most. Do not report prose style, formatting or heading shape.

**Output.** At most twelve findings, strongest first, one block each:

```
<blocking|advisory> · <lens> · <the claim, one sentence>
  evidence: <quote or command output, with path>
  change: <what the spec should say instead, one or two sentences>
```

Then:

- **Open Questions:** one line per entry — `real` or `answerable: <the answer and where it is>`.
- **Verdict:** `approve`, `revise` or `reject`, with one sentence. `approve` means no blocking finding. `reject` means the premise or the recommended approach fails and revising the text would not save it.
- **Could not check:** what you were unable to verify, and why.
- **About this brief:** two or three lines on which input you lacked, which instruction was unclear, and which lens produced nothing — this run is also a trial of the brief itself.

**Limits.** Write no file and change nothing: no edits, no `seed.mjs start`, `new-issue`, `remember` or `close`, no git command that writes. Read-only commands are fine. Ask no questions; nobody is available to answer.
````
