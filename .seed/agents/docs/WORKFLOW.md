# The workflow

How work moves through this repo, from vague idea to merged commit: which skill drives each phase, what each phase produces, and where your context window fits in.

Read it top to bottom once; after that, the [decision table](#when-to-reach-for-what) at the end is all you need.

The `seed:*` scripts below are steps the **agent** runs, not commands for you to type. The pipeline is AI-invoked end to end, and hooks enforce the quality gates around it. The README's scripts table documents each script as a command; here they appear for what they contribute to the pipeline.

## The one-paragraph version

Work is tracked as markdown files in `.seed/`, committed with the code. An idea is **grilled** into a spec, the spec is cut into **tickets**, and the ticket files land on master — open work is visible everywhere before any branch exists. You then branch into a **git worktree**, and `/implement` works the tickets as one **Batch** in one session: one start gate, then each ticket in dependency order — `seed:start` claims it, the session builds it, `seed:close` verifies it and writes the commit, stamped with a `Ticket:` trailer, the only link between a commit and its reason. One review covers the whole Batch before the branch goes up as a PR; merging it carries the `done` statuses back to master.

## The pipeline

```mermaid
flowchart LR
    A["<b>grill</b><br/>/grill-with-docs<br/>then /to-spec<br/><i>idea → spec.md</i>"]
    B["<b>tickets</b><br/>/to-tickets<br/>seed:new-issue<br/><i>spec → NN-slug.md, on master</i>"]
    C["<b>implement</b><br/>seed:start, /implement<br/><i>one ticket → working code</i>"]
    D["<b>close</b><br/>seed:close<br/><i>verify → commit + trailer</i>"]
    E["<b>PR</b><br/><i>review, merge —<br/>done lands on master</i>"]
    A --> B --> C --> D --> E
    D -.->|"next ticket,<br/>same session"| C
```

_The four phases. `seed:start` prints the position — `grill -> tickets -> [implement] -> close` — every time a ticket is claimed._

The phases are sequential per **feature**, not per repo: feature A can be in implement while feature B is still being grilled. Most days you live in the `implement → close` loop; the left half already ran.

They also differ in who they need. Grill and tickets are conversations — the agent asks, you decide. Implement and close are the agent working, you reviewing. That split drives the context rules below.

## Phase 1 — grill: sharpen the idea into a spec

You have an idea, and it is fuzzier than you think. This phase finds that out cheaply, before it becomes code.

Start `/grill-with-docs`. It interviews you in rounds: every currently answerable question arrives as a numbered batch with a recommended answer, and your answers unblock the next round. The division of labour is strict — **facts are the agent's job, decisions are yours**. Anything the codebase can answer, the agent looks up.

Don't know the domain well enough yet to answer those rounds? Start with `/explore-spec` instead. A background agent explores the codebase and drafts a first-cut `spec.md`, weighing a few implementation approaches and naming what only you can decide. Take that grounded draft into `/grill-with-docs`, or edit it directly, instead of starting the interview cold.

Would you rather judge an idea by its result than plan it? `/spike <idea>` builds it unattended on its own worktree and branch: it explores, writes a spec with a `## Decided without you` section, cuts tickets, and works them as a Batch, stopping only for irreversible actions. It ends with a report and asks whether to keep the branch as a PR or discard it whole; its tracker files never touch master.

The interview leaves a paper trail. Sharpened terms update `CONTEXT.md` inline; a decision that is hard to reverse, surprising without context, and a real trade-off becomes an Architecture Decision Record (ADR) under `docs/adr/`. That trail is why `/grill-with-docs` beats its stateless sibling `/grill-me`, which is for plans with no repo under them.

Not every question is settled by talking:

- A question that needs a **runnable answer** — does this state model feel right? — detours through `/prototype`: `/handoff` out to a scratch directory, build the throwaway, `/handoff` the answer back.
- **Reading legwork** goes to `/research`, a background agent that leaves a cited file while you keep grilling.
- An effort **too foggy for one session** is `/wayfinder` territory: map the decisions first, rejoin this pipeline when the way is clear.

When nothing is left silently assumed, run `/to-spec`. No interview; it synthesizes the thread into `.seed/issues/<feature-slug>/spec.md`: problem, solution, user stories, settled decisions, what's out of scope, and what was rejected, with reasons. Six months on, the rejected alternatives are the only part you can't reconstruct from the code.

## Phase 2 — tickets: cut the spec into tracer bullets

`/to-tickets` cuts the spec into **tracer-bullet tickets**: vertical slices, each a narrow but _complete_ path through every layer, demoable on its own, small enough to review on its own. Never horizontal layers — a "schema" ticket followed by an "API" ticket delivers nothing until the last one lands.

Each ticket names its **blocking edges** in `Blocked by:` frontmatter. Tickets whose blockers are all done form the **frontier**: what can start now. The agent proposes the breakdown, you challenge granularity and edges, then one `seed:new-issue` call per ticket publishes the approved set, scaffolding `.seed/issues/<feature-slug>/issues/NN-<slug>.md` in dependency order, blockers first.

Two sections carry the weight:

- `## What to build` — the end-to-end behaviour, not an implementation plan.
- `## Acceptance criteria` — checkboxes, and **load-bearing**: `seed:close` refuses a ticket with an unchecked box. Write them observable — "`npm run test:scripts` passes" is checkable; "the code is clean" is not.

**Tickets land on master**, before any implementation branch exists. The tracker is shared state: the frontier only works if every session sees the same one. A ticket that lives only on a feature branch is invisible work.

## Phase 3 — implement: a worktree and a session for the Batch

Two lifetimes:

- **The worktree lives for a batch.** Branch off master into a git worktree (`claude/<short-slug>`). The main checkout stays on master — the tracker stays current there, and parallel work gets its own directory. The worktree carries ticket after ticket until the batch ships. This is enforced, not just documented: `seed:start` refuses to bind a claim from the repository's main worktree at all (`EnterWorktree`, or `git worktree add <path> -b <branch>`, fixes it). `SEED_ALLOW_MAIN_WORKTREE=1` is the one opt-out, for a repo or situation that genuinely doesn't use worktree-per-batch — deliberately an environment variable rather than a flag, since a flag sits next to the command and is too easy to habituate into routine use.
- **The session lives for the Batch.** `/implement` claims, builds, and closes each ticket in turn in the same context ([why below](#context-handling)). `seed:start` refuses a second claim while the session's current ticket is open, so a Batch holds one claim at a time.

```mermaid
flowchart LR
    M0["<b>master</b><br/>spec + tickets 01–03<br/>land here first"]
    M1["<b>master</b><br/>01, 02 and 05 done"]
    subgraph WT["one worktree — branch claude/&lt;slug&gt;"]
        direction LR
        W1["<b>ticket 01</b><br/>start → implement → close"]
        W2["<b>ticket 02</b><br/>start → implement → close<br/><i>finding on the way → ticket 05,<br/>closed here too</i>"]
        W1 -->|"same session"| W2
    end
    M0 -->|"branch out"| W1
    W2 -->|"PR, merge"| M1
```

_Both lifetimes: one worktree and one session for the Batch, one PR home. Ticket 05 is a [finding](#when-something-turns-up-mid-ticket) — created and closed where it was found._

### The start gate

`/implement <spec-path>` works every open ticket under the spec; `/implement #N #M` or ticket paths work just those, still in dependency order. A single ticket is a Batch of one. Before any code, it shows one start gate: the ticket order, the spec's area and interface with the `ARCHITECTURE.md` conventions that apply, the conditions that stop it, and whether to land — push and open the PR — on a clean finish. The default is no. A plain "go" takes every default, and the gate is the only check-in until the Batch ends or stops.

Inside the spec's scope the Batch proceeds on its own: it records the choices the spec and conventions settle in each ticket's Built section, and it may split a ticket or add a prerequisite (`seed:new-issue` with the next free number and `--blocks`), reporting each at the end. It stops for a design choice the spec and conventions leave open, a file outside the spec's area, a change to the interface or seams beyond the spec, an irreversible action, or a finding outside the spec that blocks it.

The main session builds, so what one ticket built informs the next. It delegates only noisy work or a large self-contained ticket, handing the agent the ticket path and the earlier Built sections, not prose.

### `seed:start`

The agent claims the ticket with `seed:start`: `Status: claimed`, index regenerated, session-to-ticket binding recorded (`.seed/.local/sessions.json`, machine-local, including the tree's dirty paths at this moment as a claim-time baseline), pipeline position printed. It refuses finished tickets, and refuses to bind a claim from the main worktree (see above). Claiming twice is harmless. When agent memory is active, the claim also prints a digest of prior lessons recorded for the ticket's feature ([.seed/agents/docs/memory.md](memory.md)).

`/implement` then builds — `/tdd` at the pre-agreed seams, one red-green slice at a time. Every close checks mechanically: the gate, ticked acceptance criteria, a Built section, and the structural check. The semantic read waits for the one review per Batch (below). Formatting, lint, and tests are hook-enforced: files are fixed as they're written, and a turn cannot end red ([.seed/agents/docs/quality-gate-hooks.md](quality-gate-hooks.md)).

This phase is where the unexpected happens — a bug in untouched code, a stale comment. That fork has [its own section](#when-something-turns-up-mid-ticket).

## Phase 4 — close: verify and commit

### `seed:close`

The agent closes the ticket with `seed:close`, five steps in order: verify every acceptance box (and, for `done`, a non-empty `## Built` section — the ticket's entry in the Batch's ledger), set the terminal status, regenerate the index (git-ignored, not staged), stage the work, commit with a `Ticket: <path>` trailer. If a box is open, the script stops and leaves the ticket untouched.

```mermaid
flowchart TD
    S["seed:close"] --> V{"all boxes<br/>checked?"}
    V -->|no| X["stop — ticket untouched,<br/>exit non-zero"]
    V -->|yes| T["set Status: done"]
    T --> I["regenerate INDEX.md<br/>(git-ignored, not staged)"]
    I --> W["stage the work"]
    W --> N{"--note-file<br/>given?"}
    N -->|no| C1["one commit<br/>+ Ticket: trailer"]
    N -->|yes| C2["two commits:<br/>work, then closure"]
```

_What `seed:close` does. The note branch on the right is rare — see below._

Flags:

- `--status` defaults to `done`; `wontfix` and `superseded` skip the acceptance check — an abandoned ticket was never going to pass it.
- `--message` defaults to the ticket's title.
- `--note-file <path>` attaches a **closure note**: information that didn't exist when the implementation was written — a deliberate deviation, or after-the-fact verification. It lands in the ticket's `## Comments` **and** splits the closure into its own commit: one signal, two surfaces. Rare — about one closure in eight. A file, not a string, because `npm run` silently truncates arguments at the first newline.

**Closing is one-way.** `seed:close` refuses a terminal ticket. A closed ticket is a record; anything learned later is a new ticket referencing it. There is no reopen, deliberately.

**`seed:close` stages only what changed since this ticket's claim.** `seed:start` records the tree's dirty paths as a baseline the moment it claims. `seed:close` then stages what's dirty now minus that baseline, plus its own bookkeeping (the ticket file) — a clean tree at claim time means an empty baseline, so a solo session stages everything, same as always. A path dirty before the claim is never staged, even one this ticket itself later edits, since close can't tell that edit apart from a peer's. It's printed after the commit instead, named and reasoned, so it stays visible rather than silently absorbed.

That baseline only covers dirt predating the claim, not a peer who starts writing after it — closing that gap is what the main-worktree refusal above is for, not another staging rule.

Before closing, `/implement` asks one more question: did this ticket teach something the next session shouldn't re-pay for? If agent memory is active, `/remember` records it ([.seed/agents/docs/memory.md](memory.md)). The same question is asked earlier too, wherever a Skill stops rather than finishes — `/fix`'s guardrails ask it at the stop, while the cost is still legible.

After the commit, `seed:close` prints the structural check's warnings: a folder past its convention's limit, or a new top-level folder. They never refuse the close; the Batch review resolves them.

### One review per Batch, then land

Once every ticket in the Batch has closed, `/implement` runs `/code-review architecture` once over the branch's diff from its merge-base: four axes in one pass — Correctness, Spec, Standards, Architecture. A **blocking** finding carries evidence — a failing test, the quoted requirement, the broken convention or rule — and is fixed through `/fix` before the Batch can land. An **advisory** finding is listed and left. Every structural warning is resolved by restructuring or by an exemption with a reason.

On a clean finish the Batch pushes and opens the PR only if the start gate said land; otherwise the branch stays local with the PR description drafted. A halted Batch never pushes. A PR tracks its branch head, so commits added after opening join the review.

A new worktree is only for work that belongs in a _different_ PR. Branches don't linger: when nothing more joins one, it goes up.

## Context handling

Both rules here come from the **smart zone** — the window inside which the model still reasons sharply.

**Grill through tickets: one unbroken window.** The spec needs the grilling verbatim, and the tickets need the spec's reasoning verbatim; every compaction turns a primary source into a lossy summary. Keep `/grill-with-docs`, `/to-spec`, and `/to-tickets` inside a single window. Nearing the smart zone early? `/compact` at a phase boundary, never mid-phase.

**Implement: one window per Batch.** A Batch keeps its session across tickets, so ticket 2 is built by the session that built ticket 1 and the spec is read once. The Built sections, committed with each ticket, are the ledger: when the window runs long, a fresh session on the same worktree re-invokes `/implement` and resumes at the first open ticket.

Every other boundary is a five-option tree — continue, `/clear`, `/handoff`, subagent, `/compact`, in that order — written up in `skills/ask-matt/PHASE-BOUNDARIES.md`. The two rules above are its most common answers, precomputed.

## When something turns up mid-ticket

The part that otherwise gets re-argued every session.

Mid-ticket, something looks wrong — a bug in untouched code, a stale comment, a test passing by luck. Six questions compete: in scope, fix or defer, which commit, which branch, which PR, recorded where. One question answers them all:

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

**No — this ticket caused it.** A shortcoming of the delivery. Fix it here; that's ordinary code review. Open nothing.

**Yes — it predates the ticket.** Give it its own ticket, then choose freely: fix it now on the same branch and `seed:close` it (own commit, own trailer), or leave it `ready-for-agent` and move on. Both are correct. This is the one case where a ticket is born on a branch — it merges into the tracker with the rest.

What fails in practice is the recording, not the fixing. So the ticket comes first, the fix-or-defer choice second.

**A receipt, not a cycle.** Two script calls on the branch the agent is already on: `seed:new-issue` for the receipt, the fix, `seed:close` for the stamp. Same branch, same PR, no review round, no fresh grill → spec → tickets loop.

**The escape valve.** Not worth a line in the PR description? Then it needs no ticket. A typo in a comment is not a finding.

**Never append to the ticket you're on.** A finding is not an amendment to what found it. Never to a closed one either — `seed:close` enforces that.

### `/fix` runs this fork

The fork above is a rule; `/fix "<bug description>"` is its executable form — one defect per invocation, invoked on the branch any time between implement and the PR's merge. It reproduces the symptom, pins the root cause, asks the counterfactual, writes the failing test, fixes at the source, proves the original symptom gone, and applies the recording above. Guardrails stop it — into a `ready-for-agent` receipt for a pre-existing bug, or a report-and-revert for a shortcoming of the just-built work — when the root cause won't pin, two attempts have failed, or the fix demands design decisions. It never guesses and never loops.

**The fork outlives the close.** Post-close, "fix it in this ticket" has no open ticket to fold into — and closing is one-way. The fix gets its **own commit stamped with the originating ticket's `Ticket:` trailer**: nothing says one commit per ticket, the closed ticket _is_ the reason the fix exists, and `git log` keeps answering "why does this code exist". The ticket file itself stays untouched. `/fix` infers the ticket from the newest trailer on the branch and announces it before committing — on a multi-ticket branch, that announcement is your veto point.

**The Batch review runs this fork too.** Its blocking findings go through `/fix` exactly as described above: same counterfactual test, same trailer convention. The only difference is timing: findings surface once, after every ticket in the Batch has closed.

## When to reach for what

| You want to…                                        | Reach for                                                            |
| --------------------------------------------------- | -------------------------------------------------------------------- |
| Sharpen a vague idea, in this repo                  | `/grill-with-docs`                                                   |
| Draft a first-cut spec before you know the domain   | `/explore-spec`                                                      |
| Build an idea unattended and judge the result       | `/spike <idea>`                                                      |
| Answer a design question that needs runnable code   | `/prototype`, bridged by `/handoff`                                  |
| Turn a settled conversation into a spec             | `/to-spec`                                                           |
| Turn a spec into tickets                            | `/to-tickets`, publishing via `seed:new-issue`                       |
| See everything outstanding                          | `.seed/.local/INDEX.md`, or the `seed:ui` viewer                     |
| Start a batch of implementation work                | a worktree off master                                                |
| Work a spec's tickets as one Batch                  | `/implement <spec-path>` — it claims each via `seed:start`           |
| Work just some tickets, or one                      | `/implement #N #M`, or ticket paths                                  |
| Finish work on a ticket                             | `seed:close`                                                         |
| Record something you found but aren't fixing now    | a `seed:new-issue` receipt — then move on                            |
| Fix something that doesn't work as intended         | `/fix "<bug description>"`, on the branch, pre- or post-close        |
| Keep a lesson the next session shouldn't re-pay for | `/remember` — needs memory active, see `.seed/agents/docs/memory.md` |
| Abandon a ticket                                    | `seed:close` with `--status wontfix`                                 |
| Handle incoming bugs and requests you didn't write  | `/triage` — never on tickets `/to-tickets` made                      |
| Decide what to do at a phase boundary               | `skills/ask-matt/PHASE-BOUNDARIES.md`                                |
| Find the right skill for anything else              | `/ask-matt`                                                          |

Two things deliberately have no path here. **Reopening a closed ticket** — file a new one that references it. **Editing `INDEX.md`** — it's generated; `seed:index` rebuilds it.

## Why it's shaped this way

The trade-offs, so you don't re-litigate them:

- **Files, not GitHub Issues.** The tracker travels with the repo, works offline, diffs in review, needs no auth. Cost: no cross-repo view, no notifications. See [.seed/agents/docs/issue-tracker.md](issue-tracker.md).
- **Tickets on master, work on branches.** Branches are usually worktrees, and they come home through a PR. The one exception: a finding's ticket is born where the finding was.
- **A trailer, not a branch name.** Branch names die at merge; the `Ticket:` trailer survives in history, so `git log` can answer "why does this code exist".
- **One-way close.** A reopenable ticket becomes a thread, and threads grow until nobody reads them. Records stay small because they're immutable.
- **One window for grill → tickets, one per Batch.** The thinking phases need each other verbatim; the building phases share what each ticket built, and the Built sections carry it across a fresh session.
- **The counterfactual test, not a size test.** "Small enough to just fix?" invites a fresh argument every time — it produced five different answers to five similar findings. "Did this ticket cause it?" has one answer, the same one tomorrow.
- **No `seed:finding` command.** Considered, rejected: the two existing scripts already do the work, and the load-bearing part is the rule, not machinery. The promised revisit happened and kept that verdict: the two-call form got a driver, the `/fix` skill — a procedure around the rule and the existing scripts, still no third script.
