---
State: effort
---

## Problem Statement

Claude Code hooks in `.claude/settings.json` are supposed to enforce safety and quality behaviors: blocking edits to `.env` files, blocking ad hoc ticket-file creation outside `seed-new-issue.mjs`, auto-formatting/auto-linting touched files, regenerating `.seed/issues/INDEX.md`, and trimming noisy Bash output. On this machine, `jq` is not installed anywhere reachable by the hook execution shell (confirmed absent from Git Bash's PATH and from Windows/PowerShell's PATH). Every one of those hooks pipes its decision logic through `jq`, so every one of them silently fails at the `jq` step and produces no valid decision — which Claude Code's harness treats as "no objection," i.e. every affected hook **fails open** with no visible error to the user or the agent.

This was discovered by accident, through direct empirical testing (real `Write`/`Edit` tool calls) during a post-merge investigation on the `ticket-closure` branch — not by reading the hook code and spotting a bug. The most serious consequence: the `.env`-file edit block does nothing right now. A `Write` to a `.env` file — at the project root or nested, using forward slashes or backslashes — goes through uncaught.

Separately, and independent of the `jq` problem, the `PostToolUse` formatter hook's shell glob for triggering `INDEX.md` regeneration (`case "$f" in */.seed/issues/*/issues/*.md|...)`) never matches a Windows-style absolute path with backslash separators, which is the form `tool_input.file_path` actually takes in this environment — so even parts of a hook that don't touch `jq` can still silently no-op on Windows.

Because `seedling` is not just this repo's own tooling but a template distributed to consumer projects (confirmed: `travel-planner`, at `I:\workspace\travel-planner`) via a git-URL dependency and a curated `dist/` applied with `npx seedling apply` (see `docs/adr/0001-distribution-via-git-url-dependency.md`), and `.claude/settings.json` is one of the files that ships through that mechanism, this exact silent-failure state is duplicated verbatim in every consumer project — confirmed by inspecting `travel-planner`'s `.claude/settings.json`, which carries the identical `jq`-piped hook commands.

## Solution

Extract the logic of every `jq`-dependent hook into small, dependency-free Node scripts under a new `.claude/hooks/` directory (mirroring the pattern already proven this session in `.seed/scripts/seed-check-ticket-hook.mjs`, and mirroring the `.claude/hooks/session-start.sh` convention `travel-planner` already independently established for itself). Replace the fragile `jq`/shell one-liners in `.claude/settings.json` with thin wiring that invokes those scripts via `$CLAUDE_PROJECT_DIR`, so hooks resolve correctly regardless of which worktree a session is running in.

Ship the new `.claude/hooks/*.mjs` scripts through `seedling`'s existing `dist`/`apply` distribution mechanism — the same one that already carries `.claude/settings.json` itself — so both `seedling` and its consumer projects get working, portable hooks, and future fixes to hook logic propagate the same way other `seedling` tooling updates already do.

## User Stories

1. As a `seedling` maintainer, I want the `.env`-file edit block to actually block edits, so that a secrets file can't be silently modified or exposed without the deliberate safety check firing.
2. As a `seedling` maintainer, I want the ticket-creation guard to actually block `Write`s that bypass `seed-new-issue.mjs`, so that the tracker's frontmatter conventions can't be silently violated.
3. As a `seedling` maintainer, I want touched files to actually get auto-formatted and auto-linted via the `PostToolUse` hook, so that I don't have to run `npm run format`/`npm run lint` by hand after every edit to get the guarantee `CLAUDE.md` already documents.
4. As a `seedling` maintainer, I want `.seed/issues/INDEX.md` to actually regenerate automatically when a ticket file changes, so that the index doesn't silently drift from the tickets' real `Status:` values (as it did on the `ticket-closure` branch).
5. As a `seedling` maintainer working on Windows, I want hook path-matching to work correctly for backslash-separated absolute paths, so that a hook doesn't silently no-op purely because of which OS wrote the path string.
6. As a `seedling` maintainer, I want none of the hooks to depend on a binary (`jq`) that isn't guaranteed to be installed, so that hook behavior doesn't depend on undocumented machine setup.
7. As a `seedling` maintainer, I want a hook that fails to still fail loudly or fail safe (deny/block), not silently allow the exact thing it was supposed to prevent, so that a missing dependency can't quietly disable a safety check.
8. As a `seedling` maintainer, I want the noisy-Bash-output trimmer to keep working without `jq`, so that long test/build output still gets trimmed in the transcript.
9. As a `seedling` maintainer, I want the `Stop` gate's failure-reporting step (which currently builds its block message via `jq -n`) to not depend on `jq` either, so that a real lint/test failure still produces a valid blocking decision instead of silently letting the turn end.
10. As a `seedling` maintainer, I want each hook's decision logic covered by unit tests in the same style already used for `.seed/scripts/lib/seed-tracker.mjs`, so that a future change to hook logic can be verified without manually re-triggering every hook in a live session.
11. As a `seedling` maintainer, I want the new `.claude/hooks/*.mjs` scripts to ship through the existing `dist`/`apply` mechanism, so that fixing hook logic once in `seedling` is enough — I don't have to hand-patch every consumer project separately.
12. As a maintainer of a `seedling` consumer project (e.g. `travel-planner`), I want `.claude/settings.json` to shrink to mostly thin wiring referencing shared scripts, so that future `seedling` hook-logic fixes are less likely to conflict with the project-specific parts I've already customized (e.g. `travel-planner`'s multi-package `Stop` gate command list).
13. As a `seedling` maintainer, I want this new `.claude/hooks/` distribution tier documented in an ADR alongside `docs/adr/0001-distribution-via-git-url-dependency.md`, so that the reasoning is discoverable the same way the original distribution decision is.
14. As a `seedling` maintainer, I want `docs/agents/quality-gate-hooks.md` updated to describe the new hook scripts, so that the documentation matches what's actually configured (the same standard `ticket-closure`'s AC/status gate was held to).
15. As a `seedling` maintainer, I want a repeatable, documented way to manually verify a hook's stdin/stdout wiring in a live session (simulate a `tool_input` payload, pipe it into the script, inspect the JSON output), so that verifying hook behavior doesn't require improvising a new test method each time.
16. As a `seedling` maintainer, I want the existing `dist-build.test.mjs` coverage ("a real build never ships a script whose target file is missing from `dist/`") to continue to be the safety net for the distribution manifest, so that a forgotten manifest entry for a new hook script fails the build rather than shipping silently broken.
17. As a maintainer, I want confirmation that no `.env` file was actually exposed or mishandled while this bug was live, so that the fix can be scoped as forward-looking hardening rather than requiring incident response. (Already checked during investigation: no `.env` file existed at the affected paths before the probes; only disposable test values were used.)

## Implementation Decisions

- New `.claude/hooks/` directory in `seedling`, following the split already established by `.seed/scripts/lib/*.mjs` (pure logic) vs. `.seed/scripts/*.mjs` (thin CLI): each hook gets a pure decision/plan function in `.claude/hooks/lib/*.mjs`, plus a thin CLI script in `.claude/hooks/*.mjs` that reads the hook-event JSON from stdin, calls the pure function, and writes the hook-protocol JSON to stdout.
- Four hooks converted from `jq`/shell one-liners to this pattern:
  - `.env`-file edit block (`PreToolUse`, matcher `Write|Edit`).
  - Ticket-creation guard (`PreToolUse`, matcher `Write`).
  - Formatter/linter/`INDEX.md`-regen (`PostToolUse`, matcher `Write|Edit`) — `INDEX.md`-regen still shells out to `seed-index.mjs` as an external process (that part isn't `jq`-dependent and isn't broken), but prettier/eslint are invoked via their own programmatic Node APIs rather than shelling out to `npx prettier`/`npx eslint` as originally planned: `npx` resolves to a `.cmd` shim on Windows, which Node's `child_process` can only spawn with `shell: true`, and that would pass an attacker-influenceable file path through unescaped shell string concatenation. See `docs/adr/0002-portable-dependency-free-hook-scripts.md`.
  - Noisy-Bash-output trimmer (`PreToolUse`, matcher `Bash`).
- All path-matching logic normalizes backslash path separators before matching, reusing the normalization already written for `seed-check-ticket-hook.mjs`, fixing the Windows glob bug as a side effect of the rewrite.
- `.claude/settings.json` entries for these four hooks become thin wiring: `"command": "node $CLAUDE_PROJECT_DIR/.claude/hooks/<name>.mjs"`, using `$CLAUDE_PROJECT_DIR` the same way `travel-planner`'s own `session-start.sh` hook already does, so the path resolves correctly per-worktree rather than being hardcoded.
- The `Stop` gate keeps its project-owned list of commands to run (lint/typecheck/test — genuinely different per consumer project, e.g. `travel-planner`'s multi-package chain vs. `seedling`'s single-package one), but its `jq`-dependent step — building `{"decision":"block","reason":...}` from captured failure output — factors into one small shared script (e.g. `.claude/hooks/report-gate-failure.mjs`) that takes the failure text on stdin and prints the JSON, callable from any project's `Stop` command regardless of what ran before it.
- `.claude/hooks/*.mjs` files (both the `lib/` logic files and the CLI wrappers) added to `scripts/lib/dist-manifest.mjs`'s `copy` tier, alongside the existing `.claude/settings.json` entry, so they ship via the existing `npx seedling apply` flow without any new distribution machinery.
- New ADR recorded alongside `docs/adr/0001-distribution-via-git-url-dependency.md` documenting the decision to extract hook logic into a portable, dependency-free `.claude/hooks/` tier shipped through the existing distribution mechanism.
- `docs/agents/quality-gate-hooks.md` updated to describe each converted hook, its script path, and the `.claude/hooks/` convention in general.
- Rolling the update out to `travel-planner` (or any other existing consumer) is explicitly a separate, manual step the maintainer does later via `npx seedling apply` against a newly tagged `seedling` release, followed by manual reconciliation where `travel-planner`'s `.claude/settings.json` has already diverged (its `Stop` gate's multi-package command list) — per the existing skip-and-report drift model in `docs/adr/0001-...`. Nothing in this spec automates that rollout.

## Testing Decisions

- A good test here verifies external behavior: given a `tool_input`-shaped input (a file path, or a `Bash` command string), what decision comes out (allow/deny/block, and the reason text) — not implementation details like "did it call `jq`" or "did it call `tr`."
- Each hook's pure decision/plan function gets `node:test`/`assert/strict` unit tests, in the same file-per-module style as `.seed/scripts/lib/seed-tracker.test.mjs`, covering: the "should block/deny" case, the "should allow" case, backslash-path and forward-slash-path inputs, and any status/exemption logic specific to that hook (e.g. the ticket-creation guard's "file already exists" exemption).
- The thin CLI/stdin-wrapper layer for each hook is manually/live-verified in a real Claude Code session — this repo has no automated harness for hook wiring itself (same as `ticket-closure`'s AC/status gate, ticket 02), and this spec doesn't propose building one. The verification recipe used during this investigation — `node -e "process.stdout.write(JSON.stringify(payload))" | node .claude/hooks/<name>.mjs` to simulate a `tool_input` payload, plus a real `Write`/`Edit` tool call against a disposable path as the final check — should be written down (in `docs/agents/quality-gate-hooks.md` or alongside the tickets) as the repeatable way to do this, rather than improvised fresh each time.
- Distribution correctness (the new `.claude/hooks/*.mjs` files actually reaching `dist/`) is already covered by the existing `scripts/lib/dist-build.test.mjs` test asserting a real build never ships a script whose target file is missing from `dist/` — no new test needed there, only correct entries in `scripts/lib/dist-manifest.mjs`.

## Out of Scope

- Actually rolling the fixed hooks out to `travel-planner` or any other existing consumer project — that's a manual `npx seedling apply` plus reconciliation the maintainer does once a new `seedling` version is tagged, not part of this spec's implementation.
- Converting the `Stop` gate's project-specific list of lint/typecheck/test commands into shared/portable logic — those inherently differ per consumer and stay project-owned; only the `jq`-dependent failure-reporting step is being made portable.
- Retroactively investigating or remediating any consequence of the hooks having been silently broken before this fix — the investigation already confirmed no real `.env` file existed at the probed paths and only disposable test values were used; this spec is forward-looking hardening, not incident response.
- A general dependency-availability check (e.g. verifying `jq`, or any other external binary, is installed before relying on it in a hook) — sidestepped entirely by removing the `jq` dependency from hook logic rather than adding a check for it.
- Adding new hook behaviors beyond what already exists — this spec ports existing behavior to a working implementation; it doesn't add new checks.

## Further Notes

- Root cause was confirmed by direct empirical testing, not just code reading: real `Write`/`Edit` tool calls against `.env` paths (project-root and nested, forward-slash and backslash) went through unblocked; a real `Write` creating a ticket file outside `seed-new-issue.mjs` went through unblocked; a deliberately unformatted `.mjs` file was left untouched by the formatter hook; an isolated `Status:` edit did not regenerate `INDEX.md`. `jq` was confirmed absent via `which`, filesystem search of common install locations, and a separate PowerShell/`winget` check — three independent angles, same result.
- This spec builds directly on `.seed/scripts/seed-check-ticket-hook.mjs` (from the `ticket-closure` feature), which is the proof-of-concept for the "pure Node hook script, no `jq`" pattern this spec generalizes to the rest of `.claude/settings.json`.
- See `docs/adr/0001-distribution-via-git-url-dependency.md` for the existing distribution model this spec builds on top of, and `docs/agents/quality-gate-hooks.md` for the hook documentation this spec will need to update.
