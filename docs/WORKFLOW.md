# The workflow

How work moves through this repo, from a vague idea to a merged commit — which skill drives each phase, which command each phase ends with, and where your context window fits in.

This is the tutorial. Read it top to bottom once; after that you'll only come back for the [decision table](#when-to-reach-for-what) at the end. It is not a reference for the tracker's file format (that's [docs/agents/issue-tracker.md](agents/issue-tracker.md)), not the rulebook the agent loads (that's [CLAUDE.md](../CLAUDE.md)), and not the full skill map (that's `/ask-matt` — the router this workflow is a path through).

## The one-paragraph version

Work is tracked as markdown files in `.seed/`, committed alongside the code. An idea gets **grilled** into a spec, the spec gets cut into **tickets**, and the ticket files land on master — so the open work is visible from anywhere, before any branch exists. Then you branch out into a **git worktree** and work the frontier there, ticket by ticket, each in a fresh session: `npm run seed:start` claims it, `/implement` builds it, `npm run seed:close` verifies it and writes the commit — stamped with a `Ticket:` trailer, the only thing connecting a commit to the reason it exists. When the batch is complete, the branch goes up as a PR, and merging it carries the closed tickets' `done` status back to master. Everything else below is the detail of those four phases, plus what to do when something unexpected turns up in the middle of one.

## The pipeline

```mermaid
flowchart LR
    A["<b>grill</b><br/>/grill-with-docs<br/>then /to-spec<br/><i>idea → spec.md</i>"]
    B["<b>tickets</b><br/>/to-tickets<br/>seed:new-issue<br/><i>spec → NN-slug.md, on master</i>"]
    C["<b>implement</b><br/>seed:start, /implement<br/><i>one ticket → working code</i>"]
    D["<b>close</b><br/>seed:close<br/><i>verify → commit + trailer</i>"]
    E["<b>PR</b><br/><i>review, merge —<br/>done lands on master</i>"]
    A --> B --> C --> D --> E
    D -.->|"next ticket,<br/>fresh session"| C
```

_The four phases. `npm run seed:start` prints your position — `grill -> tickets -> [implement] -> close` — every time you claim a ticket._

The phases are sequential per **feature**, not per repo — you can be implementing feature A while feature B is still being grilled. Most days you live in the `implement → close` loop on the right, because the left half already ran.

The phases also differ in _who they need_. Grill and tickets are conversations — the agent asks, you decide. Implement and close are mostly the agent working, with you reviewing. That split is why the context rules below treat the two halves differently.

## Phase 1 — grill: sharpen the idea into a spec

You have an idea, and it is fuzzier than you think. This phase exists to find that out cheaply, before it becomes code.

Start `/grill-with-docs`. It interviews you in rounds: every question you can answer _now_ comes as a numbered batch, each with the agent's recommended answer, and your answers unblock the next round. The division of labour is strict — **facts are the agent's job, decisions are yours**. Anything the codebase can answer, the agent looks up instead of asking.

The interview is stateful. As terms sharpen, `CONTEXT.md` (the domain glossary) updates inline; when a decision is hard to reverse, surprising without context, _and_ the result of a real trade-off, it becomes an ADR under `docs/adr/`. That paper trail is the reason to prefer `/grill-with-docs` over its stateless sibling `/grill-me`, which is for plans with no repo under them.

Some questions can't be settled by talking:

- A question that needs a **runnable answer** — does this state model feel right, what should this UI look like — detours through `/prototype`: `/handoff` out to a scratch directory, build the throwaway, `/handoff` the answer back.
- A question that needs **reading legwork** goes to `/research`, a background agent that leaves a cited file while you keep grilling.
- An effort **too foggy to hold in one session at all** isn't a grilling candidate yet — that's `/wayfinder` territory, which maps decisions first and merges back onto this pipeline when the way is clear.

When the frontier is empty — no question left silently assumed — run `/to-spec`. It doesn't interview; it synthesizes the thread you just had into `.seed/issues/<feature-slug>/spec.md`: problem, solution, user stories, the implementation and testing decisions you settled, what's out of scope — and what was considered and rejected, with the reason. Six months on, the rejected alternatives are the only part you can't reconstruct from the code.

## Phase 2 — tickets: cut the spec into tracer bullets

`/to-tickets` breaks the spec into **tracer-bullet tickets**: vertical slices, each cutting a narrow but _complete_ path through every layer, each demoable on its own, each sized to fit one fresh context window. Not horizontal layers — a "do the schema" ticket followed by a "do the API" ticket delivers nothing until the last one lands.

Each ticket declares its **blocking edges** — the tickets that must finish first, recorded in `Blocked by:` frontmatter. The set of tickets whose blockers are all done is the **frontier**: what can start right now. The agent proposes the breakdown, you challenge granularity and edges, and only the approved set gets published:

```bash
npm run seed:new-issue -- <feature-slug> "Add the thing that does the thing"
```

That scaffolds `.seed/issues/<feature-slug>/issues/NN-<slug>.md` with the frontmatter correct and the number taken — numbered in dependency order, blockers first. Prefer it over hand-writing the file; a malformed header fails the next lint gate.

Each ticket carries two sections that matter:

- `## What to build` — the end-to-end behaviour this ticket makes work, not an implementation plan.
- `## Acceptance criteria` — checkboxes, and **they are load-bearing**: `seed:close` refuses to close a ticket with an unchecked box, so they are the contract that decides when you're allowed to stop. Write them as things you could observe — "`npm run test:scripts` passes" is checkable; "the code is clean" is not.

**The tickets land on master.** Commit the spec and the ticket files there before any implementation branch exists. The tracker is shared state — the frontier is only a frontier if every session and every branch sees the same one. A ticket that lives only on a feature branch is invisible work.

```mermaid
flowchart LR
    M0["<b>master</b><br/>spec + tickets 01–03<br/>land here first"]
    M1["<b>master</b><br/>01, 02 and 05 done"]
    subgraph WT["one worktree — branch claude/&lt;slug&gt;"]
        direction LR
        W1["session 1<br/>seed:start 01 → work<br/>→ seed:close 01"]
        W2["session 2 (/clear)<br/>seed:start 02 → work<br/>+ finding → ticket 05,<br/>closed right here"]
        W1 --> W2
    end
    M0 ==> M1
    M0 -->|"branch out"| W1
    W2 -->|"PR, merge"| M1
```

_The branching model: master is the thick lane — tickets are born there, and your main checkout stays there. One worktree carries the batch, a fresh session per ticket inside it, and comes home through a PR that carries every closed ticket's `done` status. Ticket 05 in the second session is a [finding](#when-something-turns-up-mid-ticket) — its ticket is created and closed right where it was found._

## Phase 3 — implement: one ticket, one branch, one session

Two lifetimes are at play here, and they're different:

- **The worktree lives for a batch.** When implementation on a feature starts, branch off master into a git worktree (`claude/<short-slug>` is the branch convention). Your main checkout never leaves master — the tracker stays current there, and parallel work doesn't fight over one working directory. The worktree then carries ticket after ticket until its batch ships.
- **The session lives for one ticket.** Each ticket starts with a fresh context window (`/clear` between tickets — each is self-contained by construction, so the last one's context is disposable) and a fresh claim:

### `seed:start`

```bash
npm run seed:start -- .seed/issues/<feature>/issues/NN-<slug>.md
```

This sets `Status: claimed`, regenerates the tracker index, records which session is working which ticket (in `.seed/.sessions.json`, machine-local), and prints your pipeline position. It refuses a ticket that's already finished; running it twice on the same ticket is a harmless re-claim.

Then `/implement` builds the ticket — driving `/tdd` internally where seams were pre-agreed, one red-green slice at a time, and asking you before handing non-trivial work to `/code-review` — the review round is real for anything substantial and skipped for simple work; QA against the acceptance criteria is never skipped, because `seed:close` enforces it. Two gates run whether you ask or not, if you're inside Claude Code: every file written gets formatted and lint-fixed, and a turn can't end while lint or the test suite is red. Working outside Claude Code, run them yourself:

```bash
npm run format && npm run lint && npm run test:scripts
```

This phase is also where the unexpected happens — a bug in code you didn't touch, a stale comment, a test passing by luck. That fork has [its own section](#when-something-turns-up-mid-ticket) below.

## Phase 4 — close: verify and commit

### `seed:close`

```bash
npm run seed:close -- .seed/issues/<feature>/issues/NN-<slug>.md -m "What changed"
```

One command does five things in order: verifies every acceptance-criteria box is checked (and stops, leaving the ticket untouched, if one isn't), sets the terminal status, regenerates and stages the index, stages your work, and commits with a `Ticket: <path>` trailer.

```mermaid
flowchart TD
    S["seed:close"] --> V{"all boxes<br/>checked?"}
    V -->|no| X["stop — ticket untouched,<br/>exit non-zero"]
    V -->|yes| T["set Status: done"]
    T --> I["regenerate + stage INDEX.md"]
    I --> W["stage the work"]
    W --> N{"--note-file<br/>given?"}
    N -->|no| C1["one commit<br/>+ Ticket: trailer"]
    N -->|yes| C2["two commits:<br/>work, then closure"]
```

_What `seed:close` does. The note branch on the right is rare — see below._

Useful flags:

- `--status` defaults to `done`. It also takes `wontfix` and `superseded`, which skip the acceptance-criteria check — a ticket you're abandoning was never going to satisfy them.
- `--message` defaults to the ticket's title, which is usually right.
- `--note-file <path>` is for a **closure note**: something that did not exist when you wrote the implementation — a deliberate deviation from what the ticket asked for, or verification performed afterwards. It writes the file into the ticket's `## Comments` **and** splits the closure into its own commit, because those are one signal rather than two decisions. Roughly one closure in eight needs it. It takes a file rather than a string on purpose: `npm run` silently truncates any argument at its first newline, and a note worth writing is more than one paragraph.

**Closing is one-way.** `seed:close` refuses a ticket that's already terminal. A closed ticket is a record, not a document you keep editing; anything learned afterwards is a new ticket that references it. There is no reopen, and that's deliberate.

After the close commit, one decision: **open the PR now, or keep going?** The committed work is safe on the branch either way — a branch can accumulate a few closed tickets before it ships, each with its own trailer, so nothing blurs together. Opening the PR is the review round; merging it is what carries every closed ticket's `done` status back to master. One mechanical fact to keep in mind: a PR tracks its branch head, so anything you commit after opening it joins the review.

**Either way, the next ticket starts the same:** `/clear`, then `seed:start` the next frontier ticket, in the same worktree. The session binding is per-session and per-worktree (`.seed/.sessions.json`, gitignored), so a fresh session simply claims anew — nothing carries over, and nothing needs to. A new worktree is only needed when work should land in a _different_ PR than the branch you're standing on.

What doesn't happen is a branch that lingers: once nothing more is naturally joining it, it goes up.

## Context handling

The two halves of the pipeline have opposite context rules, and both come from the same constraint: the **smart zone**, the window (~150k tokens) inside which the model still reasons sharply.

**Grill through tickets runs in one unbroken window.** The spec wants the grilling verbatim, and the tickets want the spec's reasoning verbatim — each step needs the previous one as a **primary source**, and every compaction turns a primary source into a lossy summary of itself. Don't `/compact` or `/clear` between `/grill-with-docs`, `/to-spec`, and `/to-tickets`. If the session approaches the smart zone before the tickets exist, don't push on degraded — `/compact` at the nearest phase boundary, never mid-phase, and carry on.

**Implement starts fresh every time.** `/clear` between tickets. This is what the tickets were sized for — each is self-contained, carries its own acceptance criteria, and fits one window — so nothing from the last ticket's session is needed, and dragging it along just spends smart zone on noise.

At any other boundary, the full decision is a five-option tree — continue, `/clear`, `/handoff`, subagent, `/compact`, in that order, with `/compact` the default rather than the first reach — written up in `skills/ask-matt/PHASE-BOUNDARIES.md`. The two rules above are that tree's two most common answers, precomputed.

## When something turns up mid-ticket

This is the part that used to get re-argued every session, so it's worth reading even if you skimmed the rest.

You're implementing a ticket and notice something wrong — a bug in code you didn't touch, a stale comment, a test that only passes by luck. Six questions compete at once: in scope, fix or defer, which commit, which branch, which PR, recorded where.

There is one question, and the rest follow from it:

> **Would this problem still exist if this ticket had never been written?**

```mermaid
flowchart TD
    F["something turns up"] --> Q{"would it exist if this<br/>ticket had never been written?"}
    Q -->|"No — I caused it"| A["fix it in this ticket<br/><i>open nothing</i>"]
    Q -->|"Yes — it predates me"| T{"worth a line in the<br/>PR description?"}
    T -->|no| Z["just fix it<br/><i>no ticket</i>"]
    T -->|yes| N["seed:new-issue"]
    N --> P{"fix it now?"}
    P -->|yes| C["fix on this branch,<br/>seed:close it<br/><i>own commit, own trailer</i>"]
    P -->|no| L["leave it ready-for-agent<br/><i>move on</i>"]
```

_The findings fork. The test is counterfactual, not size-based — a two-line fix and a two-day fix sort the same way._

**No — it wouldn't exist without this ticket.** Then it's a shortcoming of what you're delivering. Fix it right here. This is ordinary code review; a reviewer who finds a gap in your work expects you to close it in your branch, not to file paperwork. Open nothing.

**Yes — it was already broken.** Then it's pre-existing work that happens to have been discovered by you. Give it its own ticket. Then choose freely: fix it now on the branch you're already on and close it with its own commit and its own trailer, or leave it `ready-for-agent` and carry on. Both are correct. (This is the one case where a ticket is born on a branch instead of master — it merges into the tracker with the rest of the branch.)

The half that actually fails in practice is the recording, not the fixing — which is why the ticket comes first and the fix-or-defer choice comes second.

**A ticket here is a receipt, not a cycle.** This is the point people get wrong and then abandon the process over. It is two commands on the branch you're already on:

```bash
npm run seed:new-issue -- <feature> "Fix the arg mismatch" --status claimed
# ...fix it...
npm run seed:close -- .seed/issues/<feature>/issues/NN-fix-the-arg-mismatch.md -m "Fix the arg mismatch"
```

Same branch, same PR, no separate review round, no fresh grill → spec → tickets loop. If that's what you thought was being demanded, it isn't.

**The escape valve.** Not everything deserves a file. The calibration is a judgement you already make: _if it isn't worth a line in the PR description, it doesn't need a ticket._ A typo in a comment is not a finding.

**Never append to the ticket you're on.** A finding is not an amendment to the thing that found it. And never to a closed one — that one's not a convention, it's enforced; `seed:close` will refuse.

## When to reach for what

| You want to…                                       | Reach for                                       |
| -------------------------------------------------- | ----------------------------------------------- |
| Sharpen a vague idea, in this repo                 | `/grill-with-docs`                              |
| Answer a design question that needs runnable code  | `/prototype`, bridged by `/handoff`             |
| Turn a settled conversation into a spec            | `/to-spec`                                      |
| Turn a spec into tickets                           | `/to-tickets`, publishing via `seed:new-issue`  |
| See everything outstanding                         | `.seed/issues/INDEX.md`, or `npm run seed:ui`   |
| Start a batch of implementation work               | a worktree off master                           |
| Start work on a ticket                             | `/clear`, then `npm run seed:start`             |
| Build the claimed ticket                           | `/implement`                                    |
| Finish work on a ticket                            | `npm run seed:close -- <path> -m "<subject>"`   |
| Record something you found but aren't fixing now   | `npm run seed:new-issue` — then move on         |
| Abandon a ticket                                   | `npm run seed:close -- <path> --status wontfix` |
| Handle incoming bugs and requests you didn't write | `/triage` — never on tickets `/to-tickets` made |
| Decide what to do at a phase boundary              | `skills/ask-matt/PHASE-BOUNDARIES.md`           |
| Find the right skill for anything else             | `/ask-matt`                                     |

Two things deliberately have no command. **Reopening a closed ticket** — file a new one that references it. **Editing `INDEX.md`** — it's generated; `npm run seed:index` rebuilds it.

## Why it's shaped this way

Short version of the trade-offs, so you don't re-litigate them:

- **Files, not GitHub Issues.** The tracker travels with the repo, works offline, diffs in review, and needs no auth. Cost: no cross-repo view, no notifications. See [docs/agents/issue-tracker.md](agents/issue-tracker.md).
- **Tickets on master, work on branches.** The frontier is shared state; a ticket only visible on one branch is invisible work. The one exception is a finding's ticket, born where the finding was. Branches are usually worktrees — the main checkout never leaves master — and they come home through a PR, not a direct merge.
- **A trailer, not a branch name.** Branch names get deleted after merge; the `Ticket:` trailer survives in history forever, which makes `git log` answer "why does this code exist".
- **Close is one-way.** A reopenable ticket becomes a thread, and threads grow until nobody reads them. Records stay small because they're immutable.
- **One window for grill → tickets, a fresh one per implement.** The thinking phases need each other verbatim; the building phases were deliberately cut to need nothing but the ticket.
- **The counterfactual test, not a size test.** "Is it small enough to just fix?" invites a fresh argument every time and produced five different answers to five similar findings. "Did this ticket cause it?" has one answer, and it's the same answer tomorrow.
- **No `seed:finding` command.** Considered — it would save a command and stamp the originating ticket automatically. Rejected because the two existing commands already do the work, and the load-bearing part is the rule, not more machinery. Worth revisiting if the two-command form proves heavy.
