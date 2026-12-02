---
Title: The comment-ratio gate scores TypeScript files
Status: done
Blocked by: none
---

## What to build

The comment-ratio gate blocks an edit whose comment run is disproportionate to the code under it, but it scores only `.js` and `.mjs` files. A TypeScript project such as easy-crit, where the essay-comment failure is recorded repeatedly, gets no protection from it. Score `.ts`, `.tsx`, `.mts` and `.cts` files too, with the same thresholds and the same `commentRatio.exemptFiles` setting.

Verify the scanner's line shapes hold in TypeScript before widening: a JSDoc block, a comment above a decorator or an overload signature, and a `/* */` comment inside a type literal must score the way the equivalent JavaScript does, and a `.tsx` file's JSX comments (`{/* ... */}`) must not read as a comment run over a one-line expression.

## Acceptance criteria

- [x] An edit that adds a comment run at or past the configured ratio to a `.ts`, `.tsx`, `.mts` or `.cts` file is blocked with the same reason shape as for a `.js` file.
- [x] A JSDoc block over a typed function, and a comment above a decorator, an overload or inside a type literal, score as their JavaScript equivalents do; a test covers each.
- [x] A JSX comment in a `.tsx` file does not read as a comment run over a one-line expression.
- [x] A `commentRatio.exemptFiles` entry exempts a TypeScript file, and `SEED_SKIP_COMMENT_GATE` bypasses the gate for it.
- [x] `quality-gate-hooks.md` lists the scored extensions.

## Built

- No new files. `hooks/edits/comment-ratio.mjs` scores `.mjs`, `.js`, `.ts`, `.tsx`, `.mts` and `.cts` with the same thresholds, reason shape and `exemptFiles` match. The scan keeps its line shapes: JSDoc, decorator, overload and type-literal comments read as their JavaScript equivalents, and the tests pin the code-line counts they score.
- Placement decision: a `.tsx` file marks a JSX comment (from a line opening `{/*` through the line holding `*/`) as non-comment up front, in `commentLineFlags`, and both the run scan and the code-line count read those flags. A JSX comment is expression syntax among the markup, so it forms no run and counts as code.
- `SEED_SKIP_COMMENT_GATE` needed no change: the registry hook checks it before the extension. `hooks/dispatch.integration.test.mjs` pins both the TypeScript block and the bypass; `comment-ratio.test.mjs` covers each extension, the four shapes, the JSX comment, the `//` essay in `.tsx`, and `exemptFiles` for a TypeScript path.
- `quality-gate-hooks.md` lists the scored extensions and says a JSX comment counts as code.
