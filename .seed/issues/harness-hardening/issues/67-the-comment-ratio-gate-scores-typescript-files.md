---
Title: The comment-ratio gate scores TypeScript files
Status: ready-for-agent
Blocked by: none
---

## What to build

The comment-ratio gate blocks an edit whose comment run is disproportionate to the code under it, but it scores only `.js` and `.mjs` files. A TypeScript project such as easy-crit, where the essay-comment failure is recorded repeatedly, gets no protection from it. Score `.ts`, `.tsx`, `.mts` and `.cts` files too, with the same thresholds and the same `commentRatio.exemptFiles` setting.

Verify the scanner's line shapes hold in TypeScript before widening: a JSDoc block, a comment above a decorator or an overload signature, and a `/* */` comment inside a type literal must score the way the equivalent JavaScript does, and a `.tsx` file's JSX comments (`{/* ... */}`) must not read as a comment run over a one-line expression.

## Acceptance criteria

- [ ] An edit that adds a comment run at or past the configured ratio to a `.ts`, `.tsx`, `.mts` or `.cts` file is blocked with the same reason shape as for a `.js` file.
- [ ] A JSDoc block over a typed function, and a comment above a decorator, an overload or inside a type literal, score as their JavaScript equivalents do; a test covers each.
- [ ] A JSX comment in a `.tsx` file does not read as a comment run over a one-line expression.
- [ ] A `commentRatio.exemptFiles` entry exempts a TypeScript file, and `SEED_SKIP_COMMENT_GATE` bypasses the gate for it.
- [ ] `quality-gate-hooks.md` lists the scored extensions.
