---
Title: Comment-ratio scanner and decision function
Status: claimed
Blocked by: none
---

## What to build

`.claude/hooks/lib/comment-ratio.mjs`, exporting `planCommentRatioGate(filePath, content, config)` — a pure, dependency-free scanner that walks the file's lines, finds each contiguous comment run (`^\s*(//|/\*|\*)`, blank lines don't break a run), and for any run of at least `config.minRunLines` compares its length against the code lines that immediately follow it, through the end of the brace-balanced block that code opens. It returns `{ block: true, reason }` when a run is at least `config.ratio` times longer than that following code, naming the file path, the run's line range, and the rule text (pointing at `.claude/skills/code-comments/SKILL.md`); otherwise `{ block: false }`.

Non-`.mjs`/`.js` files pass unconditionally. The first comment run in the file is exempt unconditionally (covers the mandatory ownership header and a leading module-level JSDoc block). A file whose path matches an entry in `config.exemptFiles` is exempt outright.

`config` is passed in by the caller (this ticket does not create the config-class file — ticket 02 does) — for this ticket's own tests, pass an inline literal shaped `{ minRunLines: 6, ratio: 3, exemptFiles: [] }`.

## Acceptance criteria

- [ ] `.claude/hooks/lib/comment-ratio.mjs` exports `planCommentRatioGate(filePath, content, config)` returning `{ block: boolean, reason?: string }`, per the Import and export surface in the spec.
- [ ] `.claude/hooks/lib/comment-ratio.test.mjs` (`node:test`, run via `npm run test:scripts`) covers, with an inline `{ minRunLines: 6, ratio: 3, exemptFiles: [] }` config:
  - [ ] the `78e382f` essay shape blocks (`git show 78e382f:.claude/hooks/lib/quality-gate-executor.mjs` — extract the 13-line comment over the one-line `DEFAULT_STEP_TIMEOUT_MS` export as the fixture)
  - [ ] `.seed/scripts/lib/force-resolver.mjs`'s real 18-line comment run over `createForceResolver` passes
  - [ ] `.seed/scripts/lib/dist-manifest.mjs`'s real header comment run passes
  - [ ] a first-block ownership header alone (no other comment runs) passes
  - [ ] a file path present in `config.exemptFiles` passes even with a disproportionate run
  - [ ] a non-`.mjs`/`.js` file path (e.g. `.md`) passes unconditionally regardless of content
  - [ ] a `*.test.mjs` file path is scored under the same rule, no exemption
- [ ] A test in the same suite runs `planCommentRatioGate` (with the same inline config) against the current content of every `.mjs` file under `.claude/` and `.seed/scripts/` in this repo, plus `git show 78e382f:.claude/hooks/lib/quality-gate-executor.mjs`, and asserts the result set matches this ticket's expectations (the `78e382f` blob blocks; nothing in the current tree that isn't already covered by an explicit case above unexpectedly blocks) — the sweep the spec's Further Notes ask for before implementation, so the 6-line/3x cutoff is checked against real files, not just the two hand-picked examples.
- [ ] `npm run test:scripts` passes.
