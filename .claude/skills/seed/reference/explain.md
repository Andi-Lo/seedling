# Explain

Turn a branch's changes or an existing subsystem into one short, self-contained learning document for developers who didn't write the code: what it does, how it works, and why it matters.

## Workflow

1. **Decide what's being explained.**
   - **A branch's changes**: "explain this branch", "help the team understand this PR". There is a diff to walk.
   - **An existing subsystem**: "explain how the routing algorithm works", "explain the caching layer". Code built up over many commits, which no diff shows.

   When unclear, try the diff first (step 2); an empty diff against the default branch means the subsystem shape.

2. **Gather context**
   - Read `CONTEXT.md` at the repo root if it exists, and reuse its terms.
   - Skim the ADRs, resolved per [Architecture sources](../docs/architecture-document.md), for decisions touching the area.
   - Note the primary language and framework (from `CONTEXT.md`, `package.json`, `go.mod`, `Cargo.toml`, `pyproject.toml` or similar). The reader knows that stack; explain only what is specific to _this_ change or subsystem.
   - **Branch shape**: run `git diff <default-branch>...HEAD --stat`, then read the full diff of the changed files. With nothing committed, use what is fresh in the conversation.
   - **Subsystem shape**: find the files by keyword and symbol search, starting from what `CONTEXT.md` and the ADRs point at, and read outward. Surface every relevant ADR, not only the newest: a subsystem's shape is usually the sum of several past corrections.

3. **Understand before explaining**
   - Group the files by concern (UI, business logic, data and state, routing, tests; whatever the codebase has).
   - Feynman check: explain each non-trivial piece in one plain sentence. If you can't, read the actual code (not just the diff) until you can; never paraphrase code you don't understand.
   - Pick the 2–4 concepts or patterns that carry the most explanatory weight (a new concurrency pattern, a state-management approach, a library idiom used for the first time). Ignore boilerplate and mechanical changes.

4. **Draft the document** in the structure below, for a developer who knows the project's stack but not this feature or subsystem.

5. **Save and hand off**
   - Write it to the session artifacts folder, outside the repo, as `explain-<branch-or-feature-slug>.md` or `explain-<subsystem-name>.md`.
   - If the repo has a `docs/explainers/` shelf, also offer to commit it as `docs/explainers/<slug>.md`, opening with the snapshot header and linking the living reference, per [explainers](../docs/explainers.md). Never create the shelf yourself; without one, the artifacts copy is the deliverable.
   - Tell the user the path(s) and offer to open the doc in the editor canvas.

## Document structure

Headings over prose walls. No line-by-line walkthroughs; name files and symbols instead of pasting functions.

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

- Skip what any developer on the stack already knows ("a function takes arguments").
- Use the `CONTEXT.md` term, never a synonym.
- When unsure why a decision was made, say so instead of guessing: "Why this over an alternative isn't clear from the code/ADRs — worth asking the author."
- The whole document reads in under 10 minutes; one finished sitting beats an exhaustive document the reader abandons.
- Each section answers without the next, in the order Why, What, How, so each detail has motivation to attach to.
