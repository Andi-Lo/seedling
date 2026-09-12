---
Title: Wire comment-ratio gate into the hook pipeline
Status: done
Blocked by: 01
---

## What to build

The end-to-end blocking hook: editing a `.mjs`/`.js` file through Claude Code (Write or Edit) with a disproportionate comment run is blocked before the turn ends, with a reason naming the file, the offending line range, and the rule — the same way `format-and-index.mjs` and `seed-check-ticket-hook.mjs` already run on every `Write|Edit`.

- `.claude/hooks/comment-ratio-gate.mjs` — thin CLI wrapper (seedling-owned). Reads `tool_input.file_path` and re-reads the file's on-disk content after the edit lands (not just `tool_input.new_string`/`.content`, so a run split across two edits is still caught whole), loads `comment-ratio-config.mjs`, calls `planCommentRatioGate`, and writes `{}` or `{"decision":"block","reason":...}` to stdout per the existing hook stdin/stdout contract. Honors `SEED_SKIP_COMMENT_GATE=1` as a maintainer opt-out: writes `{}` and exits before scanning.
- `.claude/hooks/lib/comment-ratio-config.mjs` — project-owned config-class file (the `quality-gate-steps.mjs` pattern from commit `8e99278`), exporting the threshold (`minRunLines: 6`, `ratio: 3`) and `exemptFiles` seeded with the `CONFIG_OVERRIDES` paths that are themselves consumer-shipped `.mjs`/`.js` config-class files (`quality-gate-steps.mjs`, `setup-steps.mjs`, `comment-ratio-config.mjs` itself) — not every `CONFIG_OVERRIDES` entry, since some (e.g. `CLAUDE.md`) are non-JS or seedling-only and would be dead weight in a consumer's copy of this file.
- Register a `PostToolUse`/`Write|Edit` entry for `comment-ratio-gate.mjs` in `.claude/settings.json`, alongside the two existing per-edit hooks.
- Add `.claude/hooks/comment-ratio-gate.mjs` to the `copy` tier in `scripts/lib/dist-manifest.mjs`'s file list (`.claude/hooks/lib/comment-ratio.mjs` and its `.test.mjs` already ship there/in `exclude` from ticket 01); add `.claude/hooks/lib/comment-ratio-config.mjs` to `CONFIG_OVERRIDES`.
- Add a bullet to `.seed/agents/docs/quality-gate-hooks.md` describing the hook, its Reconfiguring entry (tune threshold/exemptions in `comment-ratio-config.mjs`), and a Caveats note about the line-based scanner's blind spot to `//`/`/* */` inside strings or template literals.

## Acceptance criteria

- [x] `.claude/hooks/comment-ratio-gate.mjs` exists, reads `tool_input.file_path` from stdin, re-reads the file's current on-disk content, and writes `{}` or `{"decision":"block","reason":...}` to stdout — verified with the manual stdin/stdout check documented in `.seed/agents/docs/quality-gate-hooks.md` ("Manually verifying a hook's stdin/stdout wiring"), run once for a passing edit and once for a blocking one.
- [x] `.claude/hooks/lib/comment-ratio-config.mjs` exports the threshold and `exemptFiles`, and `exemptFiles` includes every `CONFIG_OVERRIDES` path (`scripts/lib/dist-manifest.mjs`) that is a consumer-shipped `.mjs`/`.js` config-class file.
- [x] `SEED_SKIP_COMMENT_GATE=1` makes the wrapper pass unconditionally, verified in the manual stdin/stdout check.
- [x] `.claude/settings.json` has a `PostToolUse`/`Write|Edit` entry invoking `comment-ratio-gate.mjs`, positioned alongside `format-and-index.mjs` and `seed-check-ticket-hook.mjs`'s entries.
- [x] `scripts/lib/dist-manifest.mjs`'s file list includes `.claude/hooks/comment-ratio-gate.mjs`, and `.claude/hooks/lib/comment-ratio.mjs` in the `copy` tier (its `.test.mjs` in `exclude`), and `.claude/hooks/lib/comment-ratio-config.mjs` in `CONFIG_OVERRIDES`.
- [x] `.seed/agents/docs/quality-gate-hooks.md` has a new bullet for this hook, covering what it does, its Reconfiguring entry, and the string/template-literal blind-spot Caveat.
- [x] `npm run lint` and `npm run test:scripts` both pass.
