---
State: effort
---

## Problem Statement

Seedling installs into Claude Code (and GitHub Copilot through the same hook block) and pi, but not Google Antigravity (App, CLI, IDE, and extensions). Antigravity discovers workspace skills under `.agents/skills/`, modular rules under `.agents/rules/*.md` (requiring YAML frontmatter with `trigger: always_on`), and lifecycle hooks under `.agents/hooks.json` with camelCase JSON payloads, distinct tool names (`run_command`, `read_file`, `write_file`, `edit_file`, plus legacy IDE tool names), and strict protojson response schemas. Without a `--google` target and Host shim, Antigravity cannot discover the `/seed` skill with valid paths, silently discards frontmatter-free rules, and cannot run Seedling's safety guards, lesson recall, format/comment gates, or Stop gate.

## Solution

**Sync** gains a `--google` flag, combinable with `--claude` and `--pi`. `--google` writes a path-rewritten copy of the **Seed bundle** into `.agents/skills/seed/`, generates `.agents/rules/seedling.md` with Antigravity's `trigger: always_on` frontmatter, and merges only a named `seedling` hook entry into `.agents/hooks.json`. A dedicated **Host shim** invoked through `seed.mjs google-hook <Event>` translates Antigravity's camelCase payloads and tool schemas into the existing hook dispatcher's Claude-shaped contract and translates decisions back into Antigravity's strict response schemas. Shared `.seed/` tracker data works unchanged across all installed **Hosts**.

## Behaviours

1. Running `sync --google` installs the **Seed bundle** (minus test files) under `.agents/skills/seed/` with `VERSION` preserved, generates `.agents/rules/seedling.md` with `trigger: always_on` frontmatter, merges the `seedling` entry into `.agents/hooks.json`, and creates missing consumer paths once.
2. A `--google`-only **Sync** writes nothing under `.claude/` or `.pi/` and leaves no `.claude` string in any installed file.
3. Host flags (`--claude`, `--pi`, `--google`) combine in any order without duplicates; omitting flags still selects `--claude`; any unknown flag fails before writing anything and names all valid flags.
4. Re-running `sync --google` against an up-to-date repository changes nothing and reports `Already up to date.`; updates replace edited bundle/rules/hook files and remove retired bundle files.
5. **Sync** preserves the consumer's own `.agents/skills/`, `.agents/rules/`, `AGENTS.md`, `GEMINI.md`, `CLAUDE.md`, and every non-`seedling` top-level entry in `.agents/hooks.json`.
6. An invalid or non-object `.agents/hooks.json` stops `sync --google` before any file is written.
7. Running `seed.mjs rules` from an `.agents/` bundle copy produces the same `.agents/rules/seedling.md` (with `trigger: always_on` frontmatter) that `sync --google` writes.
8. `.agents/hooks.json` invokes `seed.mjs google-hook <Event>` with relative paths from `.agents/` so commands work identically under POSIX `sh` and Windows `cmd.exe`.
9. `SessionStart` injects the environment check and **Lesson catalog** as an Antigravity `systemMessage` step for top-level conversations, rearms **Path triggers** for the new conversation, and routes subagent starts to `SubagentStart` so subagents receive environment checks without the main agent's catalog or rearm.
10. `PreToolUse` translates current (`run_command`, `read_file`, `write_file`, `edit_file`) and legacy IDE (`view_file`, `write_to_file`, `replace_file_content`, `multi_replace_file_content`) tool calls (including falling back to single-edit `Target`/`Replacement` when `Edits` is empty) and runs every matching guard: `.env` edit block, ticket-creation guard, unbounded-find guard, Bash file-write guard, commit-chain guard, new-issue context, and **Path trigger** lesson recall.
11. A `PreToolUse` denial exits `0` with `{"decision":"deny","reason":...}`; on POSIX, unpiped noisy test/build `run_command` calls emit `overwrite.CommandLine`, while on Windows the POSIX `tail` rewrite is skipped so PowerShell commands do not break.
12. `PreToolUse` additional context (such as **Shown lessons** and `new-issue` guidance) is stashed per tool call in an isolated file under `artifactDirectoryPath/scratch/` (or `.seed/.local/` when absent) without mutating disk on reads or contending across parallel tool calls, and `PostToolUse` appends it together with any `PostToolUse` block reason (`comment-ratio` gate, ticket `Status` check) via `overwriteResult`.
13. `PostToolUse` skips dispatching when a tool call failed (`error` non-empty) or targets an untracked tool, and runs formatting, ESLint fixing, `INDEX.md` regeneration, comment-ratio gating, and ticket `Status` checks for matching edits and merges.
14. `Stop` runs the quality gate and returns `{"decision":"continue","reason":...}` on failure up to two continuations per turn, then prints the failing step output to `stderr` and returns `{"decision":"allow"}` so an unfixable gate cannot loop forever.
15. `Stop` immediately returns `{"decision":"allow"}` for subagents, non-idle loops (`fullyIdle === false`), and non-normal terminations (`terminationReason` other than `NO_TOOL_CALL`).
16. Hook invocations align session identity with `run_command` CLI claims (`SEED_SESSION_ID` when set, otherwise `'local'`) so a ticket claimed via `seed.mjs start` is recognized as the session's own claim rather than a foreign claim, while still carrying `agent_id` for subagent lesson recall.
17. Worktree sessions hand off to the worktree's own bundle, while foreign repositories and non-git workspaces never execute an untrusted repository's bundle and always clamp missing or foreign `cwd` values to the trusted checkout.
18. Internal hook errors fail open (exit `0` with `{}` or `{"decision":"allow"}` for `Stop`); an invalid CLI event name exits `2`.

## Seams

1. **The installer (`sync` with `--google` and host flag combinations against a scratch target directory)** — existing seam, highest observable point of installation. Covers tree layout, test exclusion, path rewriting with zero `.claude` strings, `always_on` frontmatter and `seed.mjs rules` parity, `.agents/hooks.json` merging and atomic validation, idempotency, and executing the installed `.agents/hooks.json` commands from `.agents/`.
2. **The `google-hook` CLI boundary (`seed.mjs google-hook <Event>` piped Antigravity-shaped stdin JSON)** — end-to-end integration seam over a scratch repository with an installed bundle. Covers `SessionStart` (main vs subagent), `PreToolUse` guards, `PreToolUse` → `PostToolUse` lesson-recall delivery, `PostToolUse` gates, `Stop` blocking + 2-continuation cap + skip conditions, foreign-repo / non-git isolation, and omitted-`cwd` clamping.
3. **Pure translation and context-store seams** — fast unit seam testing every tool translation (including legacy IDE tools and empty `Edits` fallback), Windows vs POSIX command rewriting, Stop cap/skip decisions, and concurrent/unwritable scratch stashing without requiring an Antigravity runtime in CI.

## Placement

- **Area.** The installer (for host selection, path rewriting, and shared hook JSON merging) and a dedicated host feature inside the **Seed bundle**'s scripts directory beside `hooks/` and `pi/`, sharing trust/hand-off plumbing with `hooks/` and frontmatter-aware rule rendering with `instructions/`.
- **Interface.** `sync --google` (combinable with `--claude` and `--pi`) for consumers; `seed.mjs google-hook <Event>` invoked by `.agents/hooks.json` for Antigravity lifecycle events.
- **Conventions it follows.** Feature-grouped modules with colocated fast (`*.test.mjs`) and integration (`*.integration.test.mjs`) tests, `eslint-disable` headers, dependency-free Node, single-source **Seed bundle** with no build step ([ADR 0011](../../../docs/adr/0011-the-workflow-ships-as-one-seed-skill-bundle.md)), and Seedling-owned paths plus named hook-block merging in shared hook config files ([ADR 0010](../../../docs/adr/0010-seedling-writes-only-paths-it-owns.md)).

## Implementation Decisions

- **Workspace `.agents/` layout over a separate plugin.** Antigravity discovers `.agents/skills/`, `.agents/rules/*.md`, and `.agents/hooks.json` uniformly across the App, CLI, IDE, IDE extensions, and Remote Agents without separate plugin installation or registry distribution, matching ADR 0010's committed-file channel.
- **Shared JSON planner in the installer.** Both `.claude/settings.json` and `.agents/hooks.json` are read, validated, diffed, and written through one shared JSON plan/sync flow so invalid JSON stops `sync` before any write.
- **Single source of truth for matched tools, events, and rule frontmatter.** The Google translator owns the map of supported Antigravity tool schemas and derives the tool matcher regex and event list imported by the installer; the rule renderer owns the Antigravity `always_on` frontmatter so both `sync --google` and `seed.mjs rules` emit identical output.
- **Dispatcher stays single-shape.** All Antigravity payload/response translation lives in the Google **Host shim**; the hook dispatcher and registry keep one Claude-shaped contract and one implementation of every check.
- **Shared trust and worktree hand-off.** Trusted checkout resolution and worktree subprocess hand-off are shared between the Claude and Google hook entry points, falling back to the bundle's own root in non-git workspaces so untrusted payload paths can never steer code execution.
- **Per-call hashed stash files.** Because `PreToolUse` and `PostToolUse` run in separate processes and Antigravity's `PreToolUse` schema has no context-injection field, `PreToolUse` writes one file per hashed tool call ID into a scratch subdirectory and `PostToolUse` reads and unlinks it, avoiding read-modify-write races across parallel tool calls.
- **Session alignment without a host session env var.** Antigravity does not export `conversationId` into `run_command` subprocesses; leaving `session_id` unset in translated hook payloads lets both hooks and CLI `start`/`close` resolve identically (`SEED_SESSION_ID` when set, else `'local'`), while `SessionStart` passes `source: 'clear'` to rearm **Path triggers** for each new conversation.
- **Docs and ADR updated together.** ADR 0010 carries the Google Antigravity Host amendment, and the glossary, architecture overview, and README include Google Antigravity and `.agents/hooks.json` alongside Claude Code and pi.

## Testing Decisions

- **External behaviour only.** Tests assert the installed file tree, reported operations, JSON stdout decisions, stderr notices, and on-disk side effects — never internal helper exports.
- **Strict fast/integration tiering.** Pure translation and context-store tests run in the fast tier with no command entry point references; `sync` and `google-hook` subprocess suites run in the integration tier against scratch repositories with installed bundles and no test-only env vars.
- **Prior art.** Follows the existing `sync` scratch-directory tests, the `pi` pure translation seam, and the dispatcher's recorded-payload integration tests.
- **No Antigravity runtime in CI.** Recorded Antigravity payloads verify every hook contract in CI; live verification happens by installing `.agents/` locally and exercising `/seed`, guards, lesson recall, and `Stop` in an Antigravity session.

## Out of Scope

- Distributing Seedling through the Antigravity Marketplace or as a global `~/.gemini/config/plugins/` plugin.
- Supporting Antigravity's `PreInvocation` / `PostInvocation` events or custom MCP servers.
- Rewriting PowerShell commands with POSIX pipes on Windows.
- Adding a second payload shape directly to the core hook dispatcher.

## Further Notes

- Live smoke verification in Antigravity confirmed `/seed` discovery and `.agents/` path rewriting, `PreToolUse` commit-chain blocking, and `PreToolUse` → `PostToolUse` **Path trigger** lesson recall via `overwriteResult`.
- In Seedling's own repository, a local `.agents/` install for self-testing is excluded via `.git/info/exclude` (mirroring `/.pi/`) so `check-structure` and `git status` stay clean.
