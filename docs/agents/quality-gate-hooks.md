# Quality gate hooks

Prettier/ESLint/typecheck ([see `CLAUDE.md`](../../CLAUDE.md#code-quality-gates)) are enforced inside Claude Code via hooks in `.claude/settings.json`, rather than a git pre-commit hook or CI (neither exists yet for this repo).

## The `.claude/hooks/` scripts

Every hook below is thin wiring in `.claude/settings.json` — `node $CLAUDE_PROJECT_DIR/.claude/hooks/<name>.mjs` — calling a small, dependency-free Node script. `$CLAUDE_PROJECT_DIR` (not a relative path) so the wiring resolves correctly regardless of which worktree a session runs in, the same convention `travel-planner`'s own `.claude/hooks/session-start.sh` established.

Each hook splits into a pure decision function in `.claude/hooks/lib/<name>.mjs` (unit-tested, `node:test`, run via `npm run test:scripts`) and a thin CLI wrapper in `.claude/hooks/<name>.mjs` that reads the hook event JSON from stdin and writes the hook-protocol JSON to stdout. None of them depend on `jq` — an earlier version of every hook below was `jq`-piped, and on any machine without `jq` on `PATH` (confirmed absent on this machine) that made every one of them silently produce no valid decision, which Claude Code's harness treats as "no objection" — i.e. every affected hook failed open with no visible error. See `docs/adr/0002-portable-dependency-free-hook-scripts.md` for the full rationale. All path-matching normalizes `\` to `/` before matching, so a Windows-style absolute path (`tool_input.file_path`'s actual form on Windows) still matches.

**`env-block.mjs`** (`PreToolUse`, matcher `Write|Edit`) — denies writing/editing any path matching `.env` (root or nested, e.g. `.env`, `.env.local`, `config/.env`).

**`ticket-creation-guard.mjs`** (`PreToolUse`, matcher `Write`) — denies creating a new file under `.seed/issues/<feature>/issues/` that doesn't already exist on disk (i.e. blocks bypassing `seed-new-issue.mjs`); editing an existing ticket file is unaffected.

**`format-and-index.mjs`** (`PostToolUse`, matcher `Write|Edit`) — after Claude writes or edits a file, best-effort runs Prettier (via its programmatic API) and, for `.ts`/`.mjs`/`.js` files, ESLint with `fix: true` (also programmatic — not `npx eslint`, since `npx` resolves to a `.cmd` shim on Windows that Node can't spawn without `shell: true`, which would risk unescaped shell injection via the file path). For a file matching `.seed/issues/*/issues/*.md`, also regenerates `.seed/issues/INDEX.md` (shells out to `node .seed/scripts/seed-index.mjs`, since that script's own concern is file I/O, not JSON parsing). Silent, best-effort — keeps individual edits clean without blocking anything.

**`bash-noise-trim.mjs`** (`PreToolUse`, matcher `Bash`) — for a noisy, unpiped `npm (run) test|build`/`vitest`/`jest`/`tsc` command, rewrites it to append `2>&1 | tail -n 150` so its output doesn't flood the transcript.

**`report-gate-failure.mjs`** — not wired to an event directly; `run-quality-gate.mjs` calls its pure `buildGateFailureDecision(stepName, output)` function directly (see "`Stop`" below) rather than shelling out to this CLI wrapper. The wrapper itself stays useful for a project whose `Stop` gate is still a shell command chain rather than `run-quality-gate.mjs`'s step runner: pipe the chain's captured failure text into it (only on failure) to build the same blocking decision JSON, reported generically as step `"checks"` since a shell chain doesn't know which of its steps failed by name.

**`run-quality-gate.mjs`** (`Stop`) — runs each step in `.claude/hooks/lib/quality-gate-steps.mjs`'s `GATE_STEPS` in order via `.claude/hooks/lib/quality-gate-runner.mjs`'s `runGateSteps`, stopping at the first failure. Prints `{}` if every step passes, or a blocking decision built from `report-gate-failure.mjs`'s `buildGateFailureDecision` carrying only the failing step's own captured output — never the output of a step that already passed, and never a step that never ran. See "`Stop`" below.

**`seed-check-ticket-hook.mjs`** (`PostToolUse`, matcher `Write|Edit`, lives at `.seed/scripts/seed-check-ticket-hook.mjs` rather than `.claude/hooks/` since it's tracker-specific, not generic hook plumbing) — a second hook on the same event as `format-and-index.mjs`. Reads the tool call's own JSON payload from stdin and only acts when **this specific edit's new content** (`tool_input.new_string` for `Edit`, `tool_input.content` for `Write`) introduces a `Status: done` or `Status: resolved` line into a `.seed/issues/*/issues/*.md` file — an edit to an unrelated part of a file that's already in that state does not trigger it. On match, it runs `node .seed/scripts/seed-check-ticket.mjs <file>` (see `docs/agents/issue-tracker.md`) against the file as written; if that warns because an AC box is still unchecked, the hook returns `{"decision": "block", "reason": "<script output>"}`. `wontfix`/`superseded` are exempt, as are tickets with no `## Acceptance criteria` section (wayfinder-shaped tickets use `## Answer` instead). This was the proof-of-concept the rest of `.claude/hooks/` generalizes.

**`seed-session-hook.mjs`** (`Stop`, alongside the gate chain below; lives at `.seed/scripts/seed-session-hook.mjs` for the same reason as `seed-check-ticket-hook.mjs` — it's tracker-specific) — reads the binding `npm run seed:start` recorded for this `session_id` in `.seed/.sessions.json` and prints `{"systemMessage": "..."}`, never a blocking decision. Three cases: no binding at all → one nudge to run `seed:start` (recorded, so a session that legitimately owns no ticket hears it once); a binding whose ticket is still non-terminal → a reminder to run `seed:close`; anything else (ticket closed, ticket file gone) → silence. It warns rather than blocks by design: nothing forces `seed:start` to be run, so a forgotten start has to degrade to a nudge instead of a wall.

## `Stop`

Before Claude can end a turn, `node $CLAUDE_PROJECT_DIR/.claude/hooks/run-quality-gate.mjs` runs each named step in `.claude/hooks/lib/quality-gate-steps.mjs`'s `GATE_STEPS`, in order, stopping at the first failure:

```
lint               npm run lint
issue frontmatter  node .seed/scripts/seed-validate-issues.mjs
skills contract    node scripts/check-skills-contract.mjs
test:scripts       npm run test:scripts
```

This template ships as a single package with no `typecheck` or app-level `test` script yet. If you split code into `packages/*` sub-packages later, add `npm --prefix packages/<name> run typecheck` / `test` steps to `GATE_STEPS` (see "Reconfiguring").

If a step fails, `run-quality-gate.mjs` prints `{"decision": "block", "reason": "<that step's own captured output>"}` — stopping the turn from ending and feeding only the failing step's own output back to Claude to fix, not the output of any step that already passed or one that never ran. This is the actual enforcement mechanism — `CLAUDE.md` alone is guidance Claude could in principle ignore; this hook can't be.

## Manually verifying a hook's stdin/stdout wiring

There's no automated harness for hook wiring itself (only the pure decision functions in `.claude/hooks/lib/` are unit-tested) — verify a `.claude/hooks/*.mjs` CLI wrapper live in a session:

```bash
node -e "process.stdout.write(JSON.stringify({tool_input:{file_path:'.env'}}))" | node .claude/hooks/env-block.mjs
node -e "process.stdout.write(JSON.stringify({tool_input:{command:'npm test'}}))" | node .claude/hooks/bash-noise-trim.mjs
printf 'lint failed: 2 errors' | node .claude/hooks/report-gate-failure.mjs
node .claude/hooks/run-quality-gate.mjs   # no stdin needed — runs GATE_STEPS directly against the repo on disk
```

Simulate the `tool_input` shape the real hook event would carry (`file_path`, `command`, `new_string`/`content`, etc. depending on the hook), pipe it in, and inspect the JSON printed to stdout. Follow up with a real `Write`/`Edit`/`Bash` tool call against a disposable path/value as the final check — the stdin simulation proves the script's own logic, the real call proves the wiring in `.claude/settings.json` actually invokes it.

## Reconfiguring

Edit `.claude/settings.json` directly (see the `update-config` skill for hook schema details). Things you might want to change:

- **Drop the per-edit auto-fix** — remove the `PostToolUse` entry pointing at `format-and-index.mjs` if you'd rather review formatting/lint diffs yourself before they're silently applied.
- **Add or remove a `Stop` gate step** — edit `GATE_STEPS` in `.claude/hooks/lib/quality-gate-steps.mjs` directly; no `.claude/settings.json` change needed. This is the reconfiguration point the "This template ships as a single package" note above points at.
- **Loosen the `Stop` gate to a warning instead of a block** — edit `run-quality-gate.mjs`'s `main()` to print `{"systemMessage": "..."}` on failure instead of the `buildGateFailureDecision` result, so it's visible but non-blocking.
- **Scope the auto-fix to fewer files** — edit `planFormatAndIndex` in `.claude/hooks/lib/format-and-index.mjs` to add a path check if you want it narrower than "every file Claude touches."
- **Loosen the ticket AC/status gate to a warning** — edit `seed-check-ticket-hook.mjs`'s catch branch to print `{"systemMessage": reason}` instead of `{"decision": "block", "reason": reason}`, or remove its `PostToolUse` entry entirely to drop the check. To also require it on plain `Status:` edits that don't happen through a scoped `Edit`/`Write` (e.g. a Bash `sed`), you'd need a separate check in the `Stop` gate — not currently wired.

After editing, validate the JSON and that the hook is wired to the right event/matcher:

```bash
python3 -m json.tool .claude/settings.json > /dev/null && echo "valid json"
```

Then reload the hook config in-session with `/hooks` (settings.json changes aren't always picked up automatically mid-session).

## Caveats

- Only active inside Claude Code — running `git commit` from a plain terminal, or another tool entirely, bypasses these. Run `npm run format && npm run lint && npm run typecheck` manually in that case.
- The `Stop` hook re-runs on every turn end, including turns with no code changes. Fine for this repo's size; worth revisiting if lint/typecheck get noticeably slower as the codebase grows.
- `settings.local.json` (gitignored, personal permission allowlist) is separate from `settings.json` (committed, these hooks) — don't confuse the two when looking for this config.
- `.claude/hooks/*.mjs` files must be added to `scripts/lib/dist-manifest.mjs`'s `copy` tier by hand to actually ship to consumer projects — nothing enforces that automatically (see `docs/adr/0001-distribution-via-git-url-dependency.md`).
