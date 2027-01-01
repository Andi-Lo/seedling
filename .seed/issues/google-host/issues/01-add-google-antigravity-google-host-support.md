---
Title: Add Google Antigravity (--google) host support
Status: done
Blocked by: none
---

## What to build

Deliver the complete Google Antigravity **Host** target in one slice, covering every Behaviour (1–18) and Implementation Decision in [spec.md](../spec.md):

- Workspace `.agents/` installation via `--google` (combinable with `--claude` and `--pi`), shared JSON planning/syncing for hook configuration files, and frontmatter-preserving rule generation shared between **Sync** and the rules command.
- The Google Antigravity **Host shim** (`google-hook`), sharing trusted-checkout resolution and worktree hand-off with the Claude hook entry, consolidating supported Antigravity tool schemas into a single map shared with the installer, stashing per-call hook context in isolated hashed scratch files, and aligning session identity with `run_command` CLI claims.
- Fast unit tests, end-to-end installer and hook integration tests, and the ADR 0010 amendment, glossary, architecture overview, and README updates.

## Acceptance criteria

- [x] `sync --google` installs the **Seed bundle** (minus test files) with `VERSION` preserved, generates the always-on rules file with `trigger: always_on` frontmatter, merges only the `seedling` entry into the Antigravity hooks configuration, and creates missing consumer paths once (Behaviours 1, 5).
- [x] A `--google`-only **Sync** writes nothing under Claude or pi directories, leaves no `.claude` string in any installed file, preserves all consumer files and sibling hook entries, fails atomically on invalid hooks JSON, and is idempotent on re-run and updates cleanly (Behaviours 2, 3, 4, 5, 6).
- [x] Running the rules command from an installed Antigravity bundle produces the exact same `trigger: always_on` rules file as `sync --google`, and installed hook commands run cross-platform relative to `.agents/` (Behaviours 7, 8).
- [x] `SessionStart` injects environment checks and the **Lesson catalog** as a `systemMessage` step and rearms **Path triggers** for main conversations, while routing subagent starts to `SubagentStart` (Behaviour 9).
- [x] `PreToolUse` maps all eight current and legacy Antigravity tool schemas (falling back to single-edit fields when batch edits are empty), enforces every matching guard with exit `0` denial JSON, skips POSIX `tail` command rewriting on Windows, and stashes additional context per tool call without disk mutation on reads or races under concurrency (Behaviours 10, 11, 12).
- [x] `PostToolUse` skips failed or untracked tool calls, delivers stashed context and post-edit gate blocks via `overwriteResult`, and runs formatting, linting, index regeneration, comment-ratio gating, and ticket status checks (Behaviours 12, 13).
- [x] `Stop` enforces the quality gate up to two continuations per turn before printing to `stderr` and allowing stop, skips subagents, non-idle loops, and non-normal terminations, and aligns session identity with `run_command` claims (Behaviours 14, 15, 16).
- [x] Worktree hand-off runs the worktree's bundle while foreign repositories and non-git workspaces never run an untrusted bundle, omitted or foreign working directories clamp to the trusted checkout, internal hook errors fail open, and unknown events exit `2` (Behaviours 17, 18).
- [x] ADR 0010, the glossary, the architecture overview, and the README document Google Antigravity and its shared hooks configuration consistently.

## Built

- `.claude/skills/seed/scripts/google/` (feature folder beside `hooks/` and `pi/`, per `ARCHITECTURE.md`):
  - `translate.mjs` + `translate.test.mjs` — pure translation between Antigravity's camelCase payloads/responses and the dispatcher's Claude-shaped contract, single `TOOL_TRANSLATORS` map deriving `GOOGLE_TOOL_MATCHER` and `GOOGLE_HOOK_EVENTS`, Windows vs POSIX command-rewrite handling, and Stop skip/cap rules.
  - `context-store.mjs` + `context-store.test.mjs` — per-call SHA-256-hashed scratch stash for `PreToolUse` → `PostToolUse` context delivery (`artifactDirectoryPath/scratch/` with `.seed/.local/` fallback), concurrency-safe and fail-open without touching disk on reads.
  - `hook.mjs` + `hook.integration.test.mjs` — CLI adapter for `seed.mjs google-hook <Event>` using shared trust/hand-off helpers, bundle-root fallback in non-git workspaces, omitted/foreign `cwd` clamping, and end-to-end tests against installed scratch bundles.
- `.claude/skills/seed/scripts/hooks/trust.mjs` and `hooks/hook.mjs` — extracted shared `resolveHookCheckout` and `handOffToWorktree` helpers used by both Claude and Google hook entries.
- `.claude/skills/seed/scripts/seed.mjs` — registered the `google-hook` command entry point.
- `.claude/skills/seed/scripts/instructions/rules.mjs` — exported `GOOGLE_RULES_FRONTMATTER` and preserved `trigger: always_on` when `seed.mjs rules` runs from `.agents/skills/seed/`.
- `bin/sync.mjs` + `bin/sync.integration.test.mjs` — added the `--google` host target, shared `planJsonFile`/`syncJsonFile` helpers for `.claude/settings.json` and `.agents/hooks.json`, imported `GOOGLE_HOOK_EVENTS`/`GOOGLE_TOOL_MATCHER`/`GOOGLE_RULES_FRONTMATTER` from the bundle, and added installer + live-command integration tests.
- `docs/adr/0010-seedling-writes-only-paths-it-owns.md`, `ARCHITECTURE.md`, `CONTEXT.md`, and `README.md` — documented Google Antigravity (`--google`) and `.agents/hooks.json`'s `seedling` entry consistently.
