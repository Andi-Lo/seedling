---
name: code-comments
description: Deciding whether and how to comment code — writing or reviewing JSDoc/docstrings, inline comments, or comment density in a diff. Use when adding a comment, writing a function signature, or a diff has more comment lines than logic lines.
---

Two comment kinds exist here, nothing else does. Every comment you're about to write is one of these two, or it's noise — cut it.

## Surface comments — the public contract

A JSDoc/docstring block on an **exported** function, class, or type. States the contract a caller depends on: what it does, params, return, thrown errors — not how it's implemented.

- Exported/public signature → surface comment. Internal helper, private method, local function → skip it; the name and a glance at the body are the contract.
- Document behavior a reader can't get from the signature alone (units, ranges, side effects, error conditions) — not a restatement of the parameter names.

## Why comments — the inline exception

An inline comment earns its line only by carrying information the code cannot: a constraint from outside this file, a workaround for a specific bug, a rejected-alternative note, a non-obvious invariant. Never *what* the next line does — that's the code's job, and a comment repeating it is a **restatement**, the default failure mode.

Before writing one, name the specific non-obvious thing it carries. No answer → don't write it.

```ts
// bad — restates the line
// increment retry count
retryCount += 1;

// good — carries what the code can't
// GraphHopper retries transient 5xxs itself; this counter is only for the
// caller-visible circuit breaker, so it must not reset on those retries.
retryCount += 1;
```

## The default is zero

Most lines get no comment. A comment you can't sort into surface or why is decoration — delete it, don't soften it. This applies hardest to the failure mode in front of you right now: a comment on every variable assignment, a paragraph where a clause would do. If a function reads clearly from its name and body, a comment above it adds a second, driftable description of the same fact — one more thing to keep in sync, saying nothing a reader didn't already have.

Reaching for a comment to explain *what* a block does is usually a **smell test** failing, not a documentation gap: the fix is a better name or a smaller function, not a comment on top of the confusing one ([comments as a deodorant for unclear code](https://softwareengineering.stackexchange.com/questions/1/comments-are-a-code-smell)). Ask "could a rename or extraction make this comment unnecessary?" before writing it.

## Comments move with the code

A comment describing behavior the code next to it no longer has is worse than no comment — it's a lie the next reader trusts. Touching a line means checking whatever comments describe it:

- Signature changed (params, return type, thrown errors) → update the surface comment or it's now wrong, not just stale.
- The reason a why-comment cites no longer applies (the workaround was removed upstream, the constraint changed) → delete the comment with the code that made it necessary, or correct it.
- Never leave a comment for a future reader to notice is wrong; a wrong comment costs more than the missing one would have.
