---
Title: seedling.md's quality gate list omits the memory log step
Status: done
Blocked by: none
---

## What to build

`.claude/rules/seedling.md`'s "Code quality gates" section (line 44, under "Hooks are enforced
via Claude Code hooks in `.claude/settings.json`") lists the `Stop` gate's steps in prose:
`npm run lint`, `seed-validate-issues.mjs`, the Skill-set contract check, and
`npm run test:scripts` — four items. The actual, authoritative list —
`.claude/hooks/lib/quality-gate-steps.mjs`'s `GATE_STEPS` — runs five steps in order: `lint`,
`issue frontmatter`, `memory log` (`seed-validate-memory.mjs`), `skills contract`,
`test:scripts`. The `memory log` step is missing from the prose entirely.

`docs/agents/quality-gate-hooks.md`'s own table (lines 38-43) already lists all five steps
correctly, so this is a one-file drift: `seedling.md`'s copy fell behind when the `agent-memory`
feature added `memory log` to `GATE_STEPS` without updating this line. Fix: add
`seed-validate-memory.mjs` to the prose list in `.claude/rules/seedling.md`, in gate order.

Add a regression test so this can't silently drift again: assert that
`.claude/rules/seedling.md`'s "Code quality gates" section names every step in `GATE_STEPS`
(by the substring each step's own prose already uses — `npm run lint`,
`seed-validate-issues.mjs`, `seed-validate-memory.mjs`, `Skill-set contract check`,
`npm run test:scripts`), so a future `GATE_STEPS` addition without a matching doc update fails
the suite instead of drifting silently again. This test is maintainer-side only — a consumer's
own `quality-gate-steps.mjs` is expected to diverge from seedling's own list (see that file's
own header comment), so it belongs in `MANIFEST.exclude` and the `scripts/lib` consumer-suite
exclusions, same as the sibling `*-parity.test.mjs` checks.

## Acceptance criteria

- [x] `.claude/rules/seedling.md`'s "Code quality gates" section names all five `GATE_STEPS`
      steps, including `memory log` (`seed-validate-memory.mjs`)
- [x] A test fails when `GATE_STEPS` and `.claude/rules/seedling.md`'s prose disagree, and
      passes against the fixed file
- [x] `npm run lint` and `npm run test:scripts` pass
