---
name: code-review
description: Review the changes since a fixed point (commit, branch, tag, or merge-base) along two axes — Standards (does the code follow this repo's documented coding standards?) and Spec (does the code match what the originating issue/spec asked for?) — plus an opt-in third axis, Architecture (does the change land where the spec's Placement and Seams sections said it would?). Runs the requested axes in parallel sub-agents and reports them side by side. Use when the user wants to review a branch, a PR, work-in-progress changes, or asks to "review since X".
---

Review of the diff between `HEAD` and a fixed point the user supplies, along two axes always and a third opt-in:

- **Standards** — does the code conform to this repo's documented coding standards?
- **Spec** — does the code faithfully implement the originating issue / spec?
- **Architecture** — opt-in via the `architecture` argument. Does the change respect the spec's `## Placement` and `## Seams`, judged against `/codebase-design`?

Every axis in play runs as a **parallel sub-agent** so they don't pollute each other's context, then this skill aggregates their findings.

The issue tracker is documented in `docs/agents/issue-tracker.md`.

## Process

### 1. Pin the fixed point

Whatever the user said is the fixed point — a commit SHA, branch name, tag, `main`, `HEAD~5`, etc. — after setting aside the literal argument `architecture` if present (see step 2). If nothing else was specified, ask for it.

Capture the diff command once: `git diff <fixed-point>...HEAD` (three-dot, so the comparison is against the merge-base). Also note the list of commits via `git log <fixed-point>..HEAD --oneline`.

Before going further, confirm the fixed point resolves (`git rev-parse <fixed-point>`) and the diff is non-empty. A bad ref or empty diff should fail here — not inside parallel sub-agents.

### 2. Opt into Architecture, or not

`architecture` among the invocation's arguments opts this run into the third axis, on top of Standards and Spec — per-ticket reviews stay Standards plus Spec, and stay exactly as fast, unless a caller asks for it. Its absence means exactly two axes run, unchanged from before this axis existed.

### 3. Identify the spec source

Look for the originating spec, in this order:

1. Issue references in the commit messages (`#123`, `Closes #45`, GitLab `!67`, etc.) — fetch via the workflow in `docs/agents/issue-tracker.md`.
2. A path the user passed as an argument.
3. A spec file where `docs/agents/issue-tracker.md` says specs live (e.g. `.seed/issues/<feature-slug>/spec.md`) matching the branch name or feature.
4. If nothing is found, ask the user where the spec is. If they say there isn't one, the **Spec** sub-agent will skip and report "no spec available".

Architecture, if opted in, reads this same spec's `## Placement` and `## Seams` sections — no separate lookup. If the spec has none of these, or no spec was found at all, skip the **Architecture** sub-agent and report "no Placement section — skipped" instead of spawning it; migrating an old spec to carry one is out of scope here.

### 4. Identify the standards sources

Anything in the repo that documents how code should be written, such as `CODING_STANDARDS.md` or `CONTRIBUTING.md`.

On top of whatever the repo documents, the Standards axis always carries the **smell baseline** below — a fixed set of Fowler code smells (_Refactoring_, ch.3) that applies even when a repo documents nothing. Two rules bind it:

- **The repo overrides.** A documented repo standard always wins; where it endorses something the baseline would flag, suppress the smell.
- **Always a judgement call.** Each smell is a labelled heuristic ("possible Feature Envy"), never a hard violation — and, like any standard here, skip anything tooling already enforces.

Each smell reads *what it is* → *how to fix*; match it against the diff:

- **Mysterious Name** — a function, variable, or type whose name doesn't reveal what it does or holds. → rename it; if no honest name comes, the design's murky.
- **Duplicated Code** — the same logic shape appears in more than one hunk or file in the change. → extract the shared shape, call it from both.
- **Feature Envy** — a method that reaches into another object's data more than its own. → move the method onto the data it envies.
- **Data Clumps** — the same few fields or params keep travelling together (a type wanting to be born). → bundle them into one type, pass that.
- **Primitive Obsession** — a primitive or string standing in for a domain concept that deserves its own type. → give the concept its own small type.
- **Repeated Switches** — the same `switch`/`if`-cascade on the same type recurs across the change. → replace with polymorphism, or one map both sites share.
- **Shotgun Surgery** — one logical change forces scattered edits across many files in the diff. → gather what changes together into one module.
- **Divergent Change** — one file or module is edited for several unrelated reasons. → split so each module changes for one reason.
- **Speculative Generality** — abstraction, parameters, or hooks added for needs the spec doesn't have. → delete it; inline back until a real need shows.
- **Message Chains** — long `a.b().c().d()` navigation the caller shouldn't depend on. → hide the walk behind one method on the first object.
- **Middle Man** — a class or function that mostly just delegates onward. → cut it, call the real target direct.
- **Refused Bequest** — a subclass or implementer that ignores or overrides most of what it inherits. → drop the inheritance, use composition.

On top of the smell baseline, the Standards axis always carries the **comment baseline** too — the rules from `/code-comments` (`skills/code-comments/SKILL.md`), pasted into the Standards sub-agent's prompt in full at review time rather than duplicated here, so the two skills can't drift out of sync. The smell baseline's repo-overrides rule still applies here too: a documented repo standard that explicitly endorses something code-comments would flag wins, and the finding never reaches must-resolve status. Two more things set it apart from the smell baseline above:

- **Not a judgement call.** A code-comments violation is its own report category, not a labelled heuristic — the sub-agent cites the specific rule broken (surface comment missing/wrong, a why-comment that fails its own bar, a restatement, a stale comment) rather than hedging it as "possible."
- **The caller treats it as a hard gate.** Every code-comments finding this review surfaces must be resolved — fixed, or the flagged comment rewritten until it independently clears code-comments' own bar — before the ticket closes. Ordinary Standards findings (documented-standard breaches, smells) keep the "apply where applicable" latitude; this category doesn't. `/code-review` itself only reports the finding; enforcing the gate is the calling skill's job (see `/implement`).

### 5. Spawn every axis in play, in parallel

**Standards sub-agent prompt** — include:

- The full diff command and commit list.
- The list of standards-source files you found in step 4, **plus the smell baseline from step 4, plus the full content of `skills/code-comments/SKILL.md`** pasted in — the sub-agent has no other access to any of it.
- The brief: "Report — per file/hunk where relevant — (a) every place the diff violates a documented standard: cite the standard (file + the rule); (b) any baseline smell you spot: name it and quote the hunk; and (c) any code-comments violation: cite the specific rule broken and quote the hunk, labelled **must-resolve**. Distinguish hard violations from judgement calls within (a) and (b) — documented-standard breaches can be hard, baseline smells are always judgement calls, and a documented repo standard overrides the baseline — but (c) is never a judgement call and never optional. Skip anything tooling enforces. Keep it scan-able: one line per finding, no preamble."

**Spec sub-agent prompt** — include:

- The diff command and commit list.
- The path or fetched contents of the spec.
- The brief: "Report: (a) requirements the spec asked for that are missing or partial; (b) behaviour in the diff that wasn't asked for (scope creep); (c) requirements that look implemented but where the implementation looks wrong. Quote the spec line for each finding. Keep it scan-able: one line per finding, no preamble."

If the spec is missing, skip the Spec sub-agent and note this in the final report.

**Architecture sub-agent prompt** — only when step 2 opted in and step 3 found a Placement section to ground it. Include:

- The full diff command and commit list.
- The spec's `## Placement` and `## Seams` sections, verbatim.
- The full content of `skills/codebase-design/SKILL.md` pasted in — the sub-agent has no other access to it.
- The brief from `skills/code-review/references/architecture-axis.md`, pasted in full.

### 6. Aggregate

Present each axis's report under its own heading (`## Standards`, `## Spec`, `## Architecture` when run), verbatim or lightly cleaned. Do **not** merge or rerank findings across axes — they're deliberately separate (see _Why separate axes_).

End with a one-line summary: total findings per axis, and the worst issue _within each axis_ (if any). Don't pick a single winner across axes — that's the reranking the separation exists to prevent.

## Why separate axes

A change can pass one axis and fail another:

- Code that follows every standard but implements the wrong thing → **Standards pass, Spec fail.**
- Code that does exactly what the issue asked but breaks the project's conventions → **Spec pass, Standards fail.**
- Code that's standards-clean and spec-faithful but landed outside the spec's declared home, or grew a seam the spec never listed → **Standards pass, Spec pass, Architecture fail.**

Reporting them separately stops one axis from masking another.
