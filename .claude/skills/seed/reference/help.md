# help — which command fits

`/seed` with no argument shows this flow map. `/seed help <question>` reads the question against it and names the one command to run, with the reason in a line; when two fit, name the main-flow one first and say when the other wins.

For the tutorial behind this map, link seedling's README at the installed tag: read the tag from `.claude/skills/seed/VERSION` and point at `https://github.com/Andi-Lo/seedling/blob/<tag>/README.md#how-the-workflow-runs`.

A **flow** is a path through the commands. Most paths run along one **main flow**, and two **on-ramps** merge onto it. Everything else is standalone, or a vocabulary layer that runs underneath.

## The main flow: idea → ship

The route most work travels. You have an idea and want it built.

1. **`/seed grill`** — sharpen the idea by interview. Start here whenever you are **working in a working directory**: it's stateful, retaining what it learns in `CONTEXT.md` and ADRs. It runs the [grilling](grilling.md) method and leaves a paper trail.

   Don't know the domain well enough yet to be usefully interviewed? Start with **`/seed explore`** instead — a background agent explores the codebase and docs for you, weighs a few approaches, and hands back a first-draft [spec](spec.md) to react to. Take that draft into `/seed grill`, or edit it directly, before moving on. It front-runs `/seed spec` below — same artifact, arrived at by exploration instead of conversation.

   Would you rather judge the idea by its result than plan it? **`/seed spike`** builds it unattended on its own worktree and branch — explore, spec, tickets, a Batch — writing down every design choice it made without you, then asks whether to keep it as a PR or discard it whole. `/seed explore` gives you a draft to grill before anything is built; `/seed spike` gives you working code to judge after.

2. **Branch — can you settle every question in conversation?** If a question needs a runnable answer (state, business logic, a UI you have to see), detour through a prototype, bridged by **`/seed handoff`** in both directions:
   - **`/seed handoff`** out, then open a fresh session against that file,
   - **`/seed prototype`** to answer the question with throwaway code,
   - **`/seed handoff`** back what you learned, and reference it from the original idea thread.
3. **Branch — is this a multi-session build?**
   - **Yes** → **`/seed spec`** (turn the thread into a spec), then **`/seed tickets`** to split it into tracer-bullet Issues, each declaring its **blocking edges** (one file per Issue; layout in `.claude/skills/seed/docs/issue-tracker.md`). Then **`/seed implement <spec-path>`** works the Issues as one **Batch**: one **start gate**, each Issue from claim to close, one review per Batch.
   - **No** → **`/seed implement`** right here, in the same context window — a single Issue is a Batch of one.

   Either way, **`/seed implement`** builds each Issue at the spec's seams, holding its tests to **[testing](testing.md)**; [implement](implement.md) has the start gate, the review and fix flow, the Lesson sweep, and landing. Load **[testing](testing.md)** on its own when the question is what makes a test worth keeping, and reach for **`/seed review`** on its own whenever you want to review a branch or PR against a fixed point.

### Context hygiene

Keep steps 1–3 in **one unbroken context window**, and a Batch in one session; [the router's context handling](../SKILL.md#context-handling) gives the reasons. The limit is the **[smart zone](https://www.aihero.dev/ai-coding-dictionary/smart-zone)**: the window within which the model still reasons sharply. A session that approaches it `/compact`s at the nearest [phase boundary](help-phase-boundary-tree.md) rather than pushing on degraded.

## On-ramps

A starting situation that generates work, then merges onto the main flow.

- **Bugs and requests piling up** → **`/seed triage`**. It moves issues through triage roles and produces agent-ready issues, which **`/seed implement`** later picks up.

  Triage is only for issues **you didn't create** — bug reports, incoming feature requests, anything that arrives raw. Issues that `/seed tickets` produced are already agent-ready, so **don't triage them**.

- **Something's broken** → **[diagnosing-bugs](diagnosing-bugs.md)**. For the hard ones: the bug that resists a first glance, the intermittent flake, the regression that crept in between two known-good states. It refuses to theorise until it has a **tight feedback loop** — one command that already goes red on _this_ bug — then fixes with a regression test. Its post-mortem hands off to **`/seed architecture`** when the real finding is that there's no good seam to lock the bug down.

## Codebase health

Not feature work — upkeep.

- **`/seed architecture`** — run whenever you have a spare moment to keep the codebase good for agents to operate in. It surfaces **deepening opportunities**; picking one _generates an idea_ you can take into the main flow at `/seed grill`. It's the survey that finds the candidates; **[codebase-design](codebase-design.md)** (below) is the bench you design the chosen one on.
- **`/seed improve`** — runs one improvement cycle unattended, for a trigger such as a scheduled task to start. Without arguments it ranks the memory log's lessons, picks one that indicates a shortcoming, writes a proposal on a branch of its own, and has a skeptic challenge it; given `ready-for-agent` Issue paths, it builds them as one Batch. The merge stays yours.

## Vocabulary underneath

Two methods that run _beneath_ the commands — each the single source of truth for its vocabulary. Load them directly when the **words**, not the process, are the problem; or let the commands above pull them in.

- **[domain-modeling](domain-modeling.md)** — sharpen the project's _domain_ language: challenge a fuzzy term, resolve an overloaded word ("account" doing three jobs), record a hard-to-reverse decision as an ADR. It's the active discipline `/seed grill` drives to keep `CONTEXT.md` a clean glossary.
- **[codebase-design](codebase-design.md)** — the deep-module vocabulary (module, interface, depth, seam, adapter, leverage, locality) for designing a module's _shape_: a lot of behaviour behind a small interface at a clean seam. [testing](testing.md) and `/seed architecture` both speak it.

## Phase boundaries

At the boundary between two phases you choose among continue, `/clear`, `/seed handoff`, a subagent, and `/compact`, and the choice is the fuzziest decision in this map. [The phase-boundary tree](help-phase-boundary-tree.md) orders the five questions and the reasoning behind each. Decide **at** a boundary; mid-phase, continue or split the rest into subagents.

## Standalone

Off the main flow entirely.

- **[grilling](grilling.md)** — the interview primitive itself: one question at a time from the frontier, facts are the agent's job and decisions are yours. `/seed grill` is the named way in, and `/seed triage` and `/seed architecture` run it internally. Reach for it directly only when you want the interview with no wrapper around it.
- **`/seed prototype`** — a small, throwaway program that answers one design question: does this state model feel right, or what should this UI look like. Throwaway is a constraint on how the code is written, not a promise to destroy it: the answer folds into the real code, and the prototype itself, placed next to the code it prototypes, is kept as a **primary source** on a throwaway branch out of main, pointed at from the implementation Issue. It's the detour in step 2 of the main flow, but reach for it any time a design question is hard to settle on paper.
- **`/seed research`** — delegate reading legwork to a **background agent**: it investigates a question against **primary sources**, then leaves a cited Markdown file in the repo. Keep working while it reads. The file it produces is something to take _into_ the main flow at `/seed grill` — research feeds the thinking, it doesn't replace it.

- **`/seed explain`** — write a learning document for developers who didn't write the code, about a branch's changes or an existing subsystem: why it exists, how the pieces fit, which files to open. It teaches; it never changes the code.

- **`/seed remember`** — record one lesson, or one correction, in the memory log. Run it unprompted when a session pays for a costly, non-obvious lesson; the log feeds later sessions' Lesson catalog.

## Precondition

The issue tracker, triage labels, and doc layout the commands assume are documented in `.claude/skills/seed/docs/issue-tracker.md` and `.claude/skills/seed/docs/triage-labels.md`.
