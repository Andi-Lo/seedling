# help — which command fits

`/seed` with no argument shows this flow map. `/seed help <question>` names the one command that fits, with a one-line reason; when two fit, name the main-flow one first and say when the other wins.

Link the tutorial at the installed tag: read the tag from `.claude/skills/seed/VERSION` and point at `https://github.com/Andi-Lo/seedling/blob/<tag>/README.md#how-the-workflow-runs`.

## The main flow: idea → ship

1. **`/seed grill`** — sharpen the idea by [grilling](grilling.md) interview; start here in a working directory. It keeps what it learns in `CONTEXT.md` and ADRs.

   Too unfamiliar with the domain to be interviewed? **`/seed explore`** has a background agent explore the codebase and docs, weigh a few approaches, and return a first-draft [spec](spec.md) to grill or edit. The draft takes the place of `/seed spec`.

   Would you rather judge the idea by its result? **`/seed spike`** builds it unattended on its own worktree and branch (explore, spec, tickets, a Batch), records every choice it made without you, then asks: keep as a PR, or discard whole. `/seed explore` gives you a draft to grill before anything is built; `/seed spike` gives you working code to judge after.

2. **Does a question need a runnable answer** (state, business logic, a UI you have to see)? Detour: **`/seed handoff`** out and open a fresh session against that file, **`/seed prototype`** to answer it with throwaway code, then **`/seed handoff`** back what you learned and reference it from the original thread.
3. **Is this a multi-session build?**
   - **Yes** → **`/seed spec`**, then **`/seed tickets`** to split it into tracer-bullet Issues, each declaring its **blocking edges** (layout in `.claude/skills/seed/docs/issue-tracker.md`). Then **`/seed implement <spec-path>`** works them as one **Batch**: one **start gate**, each Issue from claim to close, one review per Batch.
   - **No** → **`/seed implement`** in the same context window; a single Issue is a Batch of one.

   [implement](implement.md) holds the start gate, review and fix flow, Lesson sweep, and landing; its tests follow [testing](testing.md). Run **`/seed review`** alone to review a branch or PR against a fixed point.

### Context hygiene

Keep steps 1–3 in one unbroken context window, and a Batch in one session ([reasons](../SKILL.md#context-handling)). A session nearing the end of the **[smart zone](https://www.aihero.dev/ai-coding-dictionary/smart-zone)**, the window where the model still reasons sharply, `/compact`s at the nearest [phase boundary](help-phase-boundary-tree.md).

## On-ramps

- **Bugs and requests piling up** → **`/seed triage`** turns raw issues you didn't create into agent-ready ones for **`/seed implement`**. Never triage Issues `/seed tickets` produced; they are already agent-ready.
- **Something's broken and resists a first glance** (intermittent flake, regression between two known-good states) → **[diagnosing-bugs](diagnosing-bugs.md)**. It builds a **tight feedback loop** (one command that goes red on _this_ bug) before theorising, fixes with a regression test, and hands off to **`/seed architecture`** when no good seam can lock the bug down.

## Codebase health

- **`/seed architecture`** — in a spare moment, survey **deepening opportunities** that keep the codebase good for agents; the one you pick becomes an idea for `/seed grill`, and its shape is designed on [codebase-design](codebase-design.md).
- **`/seed improve`** — one unattended improvement cycle, for a trigger such as a scheduled task. Without arguments it ranks the memory log's lessons, picks one that indicates a shortcoming, writes a proposal on its own branch, and has a skeptic challenge it; given `ready-for-agent` Issue paths, it builds them as one Batch. The merge stays yours.

## Vocabulary underneath

Load these when the **words**, not the process, are the problem.

- **[domain-modeling](domain-modeling.md)** — sharpen domain terms and record hard-to-reverse decisions as ADRs; `/seed grill` drives it.
- **[codebase-design](codebase-design.md)** — the deep-module vocabulary (module, interface, depth, seam, adapter, leverage, locality) for a module's shape.

## Phase boundaries

At a boundary between phases, choose among continue, `/clear`, `/seed handoff`, a subagent, and `/compact` with [the phase-boundary tree](help-phase-boundary-tree.md). Decide only at a boundary; mid-phase, continue or split the rest into subagents.

## Standalone

- **[grilling](grilling.md)** — the bare interview primitive. `/seed grill` is the named way in, and `/seed triage` and `/seed architecture` run it internally, so reach for it directly only with no command around it.
- **[testing](testing.md)** — load it on its own when the question is what makes a test worth keeping.
- **`/seed prototype`** — throwaway code that answers one design question too hard to settle on paper. The answer folds into the real code; the prototype stays beside that code on a throwaway branch out of main, a **primary source** the implementation Issue points at.
- **`/seed research`** — a **background agent** investigates a question against **primary sources** and leaves a cited Markdown file for `/seed grill`. It feeds the thinking; it does not replace grilling.
- **`/seed explain`** — a learning document on a branch or subsystem for developers who didn't write it; it changes no code.
- **`/seed remember`** — record one lesson or correction in the memory log. Run it unprompted when a session pays for a costly, non-obvious lesson.

## Precondition

The commands assume the tracker, triage labels, and doc layout in `.claude/skills/seed/docs/issue-tracker.md` and `.claude/skills/seed/docs/triage-labels.md`.
