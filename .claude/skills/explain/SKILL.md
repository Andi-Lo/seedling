---
name: explain
description: Generate a standalone learning document explaining either a branch's changes or an existing subsystem, for developers who didn't write the code. Reads CONTEXT.md, ADRs, and (for a branch) the diff to explain the feature at What/Why/How levels of abstraction, without a line-by-line walkthrough. Works for any language or framework — it infers the project's stack from the repo instead of assuming one. Trigger terms include "explain this branch", "explain what was implemented", "explain how X works", "explain the Y algorithm/subsystem", "write a learning doc", "help the team understand this PR", and requests to make generated code teachable.
---

# Explain

Turn either a branch's changes or an existing, already-merged subsystem into a short learning document for developers who didn't write the code — a single self-contained document that answers "what does this do, how does it work, and why should I understand it".

## Workflow

1. **Decide what's being explained.** Two shapes, and the rest of this workflow forks on which one applies:
   - **A branch's changes** — "explain this branch", "explain what was implemented", "help the team understand this PR". There's a diff to walk.
   - **An existing subsystem** — "explain how the routing algorithm works", "explain the caching layer" — code that's been sitting in the repo across many commits, not something a diff can show. If it's unclear which one was asked for, try the diff first (step 2): an empty diff against the default branch is itself the signal to switch to the subsystem shape.

2. **Gather context**
   - Read `CONTEXT.md` at the repo root if it exists — domain language, architecture decisions, terminology. Reuse its terms; don't invent new ones.
   - Skim `docs/adr/*` for decisions touching the relevant area.
   - Note the project's primary language/framework (from `CONTEXT.md`, `package.json`, `go.mod`, `Cargo.toml`, `pyproject.toml`, or similar) — this sets the baseline of what the reader already knows, so the doc explains what's specific to *this* change or subsystem, not the stack itself.
   - **Branch shape**: compute the diff — `git diff <default-branch>...HEAD --stat` then the full diff for changed files. If no diff (nothing committed yet), fall back to what's fresh in the conversation/context window.
   - **Subsystem shape**: there's no diff to compute, so find the relevant files by keyword/symbol search (Grep/Glob), starting from whatever CONTEXT.md and the ADRs point at, then read outward from there. Weight the ADRs more heavily than in the branch shape: a subsystem's current shape is usually the accumulated sum of several past corrections, each documented in its own ADR — surface all of them relevant to the area, not just the newest one.

3. **Understand before explaining**
   - Group the relevant files by concern (e.g. UI, service/business logic, data/state, routing, tests — adapt the groupings to what the codebase actually has).
   - For each non-trivial piece, apply the Feynman technique: try to explain it in one plain sentence. If that fails, read the actual code (not just the diff) until it's clear — never paraphrase code that isn't understood yet.
   - Identify the 2-4 concepts/patterns that carry the most explanatory weight (e.g. a new concurrency/async pattern, a state-management approach, a dependency-injection pattern, a language feature or library idiom used for the first time). Ignore boilerplate and mechanical changes.

4. **Draft the document** using the structure below. Target a developer who knows the project's language/stack but not this specific feature or subsystem. See [TEACHING-PRINCIPLES.md](TEACHING-PRINCIPLES.md) for the pedagogy this structure is based on.

5. **Save and hand off**
   - Write the doc to the session artifacts folder as `explain-<branch-or-feature-slug>.md` (branch shape) or `explain-<subsystem-name>.md` (subsystem shape) — the working copy, outside the repo.
   - If the repo has a `docs/explainers/` shelf (see its README for the convention), also offer to commit the doc there as `docs/explainers/<slug>.md`, opening with the shelf's snapshot header — `> Snapshot — written at \`<commit>\`, \`<date>\`. Living reference: \`<path>\`.` — where the reference is the doc page or spec that stays authoritative for the subject. Never create the shelf on your own; without one, the artifacts copy is the deliverable.
   - Tell the user the path(s). Offer to open the doc in the editor canvas.
   - If the doc contains non-trivial new code explanations you're unsure about, offer the rubber-duck review per user instructions before presenting as final.

## Document structure

Keep it scannable — headings over prose walls. No line-by-line code walkthroughs; link to files/symbols by name instead of pasting whole functions.

```md
# <Feature or subsystem name>

## Why
One paragraph. **Branch shape**: the problem/user need that triggered this
change. Business or UX context, not implementation. Pull from PR description,
issue, or commit messages if available. **Subsystem shape**: why the code looks
the way it does today — its history of corrections, if the ADRs show one (the
shape of a subsystem is often the sum of several past fixes, not a single
original design). If it was never significantly revised, just state its
purpose.

## What
2-4 sentences: the user/dev-visible outcome. Scope — what's in, what's explicitly
out. List the entry points (route, endpoint, exported function/class, CLI
command) a reader would start from.

## How
The architecture: how the pieces fit together, in prose + a short list or
mermaid diagram if there are >3 moving parts. Then, for each key pattern/concept
identified in step 3: name it, explain it in plain language, say why it was
chosen here over the obvious alternative, and point to the file where it lives.

## Key files
Bullet list: file path → one-line role. Not every relevant file — the ones a
reader needs to open to go deeper.

## Concepts glossary
Only for terms a developer familiar with the project's stack might not
immediately know (a new library/API, project-specific jargon from CONTEXT.md,
a design pattern name). Skip if none.

## Further reading
Links to official docs for the frameworks/libraries used, or the project's own
docs/ADRs, for concepts used.
```

## Guardrails

- Don't explain what's obvious to any developer familiar with the project's stack (e.g. "a function takes arguments"). Explain what's specific to *this* change or subsystem.
- If CONTEXT.md defines a term, use that term — don't introduce a synonym.
- If you're not confident why a decision was made, say so explicitly rather than guessing ("Why this over an alternative isn't clear from the code/ADRs — worth asking the author").
- Keep the whole doc short enough to read in under 10 minutes.
