---
State: effort
---

## Problem

The spec lane costs more than it returns, in two ways. Specs run 3,000–5,000 words, and
`/to-spec`'s template drives most of it: its "extremely extensive" user-story list is 46% of the
batch-workflow spec. And every ticket is written in full before ticket 01 teaches anything, so
ticket 02 is already a stale prediction; drafty's markdown tickets 07–15 are all behaviour found by
typing, and #15 removed what #06 built. Meanwhile 134 of drafty's 309 non-merge commits bypass the
tracker entirely, because feel-tuning work has no lane of its own.

## Decisions

- **D1 — Two lanes, one entry question.** _Is there a decision here only the user can make that the
  spec, ADRs, or conventions have not already made?_ No → fast lane. Yes → spec lane. Because a
  counterfactual question has one stable answer; a size test does not (the findings fork's lesson).
- **D2 — The fast lane keeps the gates and drops the paperwork.** Hooks, Stop gate, and tests stay;
  spec, ticket, start/close, and the Batch review go. Each commit carries `Iterates: <feature-slug>`,
  or `Refines: <closed ticket path>` when it tunes a closed ticket's work. Because the cheap
  mechanical checks are what catch regressions; the predictive documents are what go stale.
- **D3 — The fast lane is a loop with two exits.** `/iterate "<what should feel different>"`:
  change, run the app and show the result, take the user's reaction, commit. _Escalate_ the moment
  a D1 decision appears. _Harvest_ when the behaviour settles: a test pins the rule, and a
  `--status done` ticket records it if it is worth a line in the PR. Distinct from `/fix`, which
  means "does not work as intended". Because feel is judged by trying, so the record should
  describe what was learned, not what was guessed.
- **D4 — Some areas never take the fast lane.** Persistence, file formats, and shared interfaces
  are listed in **Consumer config**. A behaviour still unsettled after about five iterations is
  promoted to the spec lane. Because a long iteration means a decision is hiding.
- **D5 — A spec is a decision record.** Sections: Problem (one paragraph), Decisions (`D1…Dn`, one
  line plus a _because_ each, an ADR link for anything hard to reverse), Seams and Placement, Out
  of scope, Rejected, Open. No user stories; concrete examples live in tickets' acceptance
  criteria. Each line passes a deletion test: would the agent build differently without it?
  `seed:validate` warns above about 800 words. Because the agent can read the code; the spec holds
  only what the code cannot tell it.
- **D6 — Tickets roll.** `/to-tickets` publishes every ticket as a title with `Blocked by:` edges,
  and writes only the first ticket's body. Ticket N's body is written at its `seed:start`, from the
  spec and the Built sections before it. The riskiest ticket, the one most likely to change the
  spec, goes first. Because a ticket written just before it is built carries what the earlier
  tickets taught.
- **D7 — A spec is living until its Batch merges, then frozen.** A ticket that overturns a decision
  edits that `D` line in the same commit, marked `(changed in #NN: reason)`. This replaces
  "Divergence from the spec" sections and dated narrowing notes for in-Batch changes. After merge,
  a change is a new ticket or ADR. Because one change then lives in one place, edited by the commit
  that learned it.
- **D8 — The Batch review weights Correctness and Spec.** Both stay required and evidenced.
  Standards moves to lint and ast-grep, and code-comment findings become advisory unless a tool
  flags them. Architecture folds into the structural check. A fast-lane branch gets one
  Correctness-only pass at the PR. Because a style finding should not outrank a design one.
- **D9 — Most text-contract tests go.** Keep the few that guard a load-bearing rule; behaviour, if
  anything, is checked by evals. Because pinning prose turns every doc edit into a code change.

## Seams and Placement

- **Area.** The workflow Skills (`to-spec`, `to-tickets`, `implement`, `code-review`), a new
  `iterate` Skill, the tracker's `seed:start` and `seed:validate`, and the Harness docs.
- **Interface.** `/iterate`, the two commit trailers, and the decision-record template.
- **Seams.** The tracker scripts' existing tests, and one eval run of a Batch per lane.

## Out of scope

- Mutation testing and per-language gate steps (ADR 0012 already defers them).
- Re-shaping the grill phase; it stays as it is.

## Rejected

- **A fast lane chosen by size.** It reopens the argument every time.
- **No written record at all.** The direction found in a conversation is lost in the next session;
  this file exists because of that.
- **A living spec after merge.** It turns a record back into a thread.

## Open

- Which of D1–D9 the user does not want, or wants changed.
- Whether this lands before the `seed-bundle` Batch or after it; D5–D8 rewrite Skill text that
  seed-bundle moves.
- D7 contradicts **Spec** in `CONTEXT.md` ("immutable once written"); the glossary entry and
  `tracker-internals.md` change with it, and D7 is likely an ADR.
- Measuring: per Batch, time, tokens, blocking findings that held, and bugs after merge. Where the
  numbers live.

## Tickets

Titles only, per D6; the riskiest first.

1. Specs are decision records with a word budget
2. Tickets roll: titles at cut, bodies at claim
3. A spec is living until its Batch merges
4. `/iterate` runs the fast lane with its trailers and two exits
5. Consumer config lists the areas the fast lane never touches
6. The Batch review weights Correctness and Spec
7. Most text-contract tests retire
