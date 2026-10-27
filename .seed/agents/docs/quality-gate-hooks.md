# Quality gate hooks

Prettier/ESLint/typecheck ([see `.claude/rules/seedling.md`](../../../.claude/rules/seedling.md#code-quality-gates)) are enforced inside Claude Code via hooks in `.claude/settings.json`, rather than a git pre-commit hook or CI (neither exists yet for this repo).

## The `.claude/hooks/` scripts

Every hook below is thin wiring in `.claude/settings.json` — `node $CLAUDE_PROJECT_DIR/.claude/hooks/<name>.mjs` — calling a small, dependency-free Node script. `$CLAUDE_PROJECT_DIR` (not a relative path) so the wiring resolves correctly regardless of which worktree a session runs in, the same convention `travel-planner`'s own `.claude/hooks/session-start.sh` established.

Each hook splits into a pure decision function in `.claude/hooks/lib/<name>.mjs` (unit-tested, `node:test`, run via `npm run test:scripts`; anything that touches a process or the filesystem for real — `quality-gate-executor.mjs`, `install-dependencies.mjs`, `regen-index.mjs` — sits in its own lib file and is injected into the decision function) and a thin CLI wrapper in `.claude/hooks/<name>.mjs` that reads the hook event JSON from stdin and writes the hook-protocol JSON to stdout. None of them depend on `jq` — an earlier version of every hook below was `jq`-piped, and on any machine without `jq` on `PATH` (confirmed absent on this machine) that made every one of them silently produce no valid decision, which Claude Code's harness treats as "no objection" — i.e. every affected hook failed open with no visible error. See `docs/adr/0002-portable-dependency-free-hook-scripts.md` for the full rationale. All path-matching normalizes `\` to `/` before matching, so a Windows-style absolute path (`tool_input.file_path`'s actual form on Windows) still matches.

**`session-start.mjs`** (`SessionStart`, no matcher — every source) — verifies the environment is ready before the first edit: the `.nvmrc` Node version, that dependencies actually resolve (probed by importing `prettier` from this hook's own location, the same resolution path `format-and-index.mjs` uses — so a checkout with no `node_modules` genuinely fails, rather than guessing from a `node_modules` existence check), and, when that probe resolved into a _different_ checkout's `node_modules` (a nested worktree under `.claude/worktrees/` inheriting its parent's), that the inherited tree is the one this branch declares. On failure, returns `additionalContext`/`systemMessage` naming `npm run setup`; after a successful in-place install, the same fields say what was installed and why. See "Environment readiness" below for the inherited case, which is the one place the hook acts rather than advises.

**`subagent-start.mjs`** (`SubagentStart`, no matcher — every subagent) — the same check as `session-start.mjs`, reusing `planSessionStart` unchanged, but fired on subagent spawn instead of session start. `SessionStart` never fires again once a session's first turn has begun: spawning a subagent via the `Agent` tool is not a session boundary, so a skill that spawns many subagents into one long-running session (e.g. `/orchestrate`, `skills/orchestrate/SKILL.md`) would otherwise get exactly one environment check at the very start of the run and none per subagent. `SubagentStart` can't block subagent creation (`systemMessage` to Claude, plus the same in-place `npm install` for a wrongly inherited `node_modules`) — matching `session-start.mjs`'s own behavior, not a stronger guarantee.

**`env-block.mjs`** (`PreToolUse`, matcher `Write|Edit`) — denies writing/editing any path matching `.env` (root or nested, e.g. `.env`, `.env.local`, `config/.env`).

**`ticket-creation-guard.mjs`** (`PreToolUse`, matcher `Write`) — denies creating a new file under `.seed/issues/<feature>/issues/` that doesn't already exist on disk (i.e. blocks bypassing `seed-new-issue.mjs`); editing an existing ticket file is unaffected.

**`comment-ratio-gate.mjs`** (`PostToolUse`, matcher `Write|Edit`) — after an edit to a `.mjs`/`.js` file, re-reads the file from disk and blocks a comment run of at least `minRunLines` lines that is `ratio` times longer than the code it precedes (the `78e382f` essay shape: 13 comment lines over a one-line export). The first comment run in a file (an ownership header or leading JSDoc block) is exempt, and so is every file in the config's `exemptFiles` list: the `.mjs`/`.js` config-class files every consumer receives, matched by repo-relative suffix against the absolute path Claude Code supplies. Set `SEED_SKIP_COMMENT_GATE=1` (in the shell that launches Claude Code, or `.claude/settings.local.json`'s gitignored `env` block) to skip the gate entirely for a session — e.g. the maintainer asking Claude to write an intentionally long comment. Reconfigure by editing `minRunLines`, `ratio`, or `exemptFiles` in `.claude/hooks/lib/comment-ratio-config.mjs`. Caveat: the scanner works line by line, so a `//` or `/* */` inside a string or template literal counts as a comment and can block a file that has no essay.

**`format-and-index.mjs`** (`PostToolUse`, matcher `Write|Edit`) — after Claude writes or edits a file, best-effort runs Prettier (via its programmatic API) and, for `.ts`/`.mjs`/`.js` files, ESLint with `fix: true` (also programmatic — not `npx eslint`, since `npx` resolves to a `.cmd` shim on Windows that Node can't spawn without `shell: true`, which would risk unescaped shell injection via the file path). Before formatting, it checks Prettier's own `getFileInfo(path, { ignorePath: '.prettierignore' })` and leaves an ignored path's bytes untouched — the mechanism that keeps a harness-class path formatter-ignored by default (`.seed/issues/apply-ownership/spec.md`) from being reintroduced as a phantom edit mid-session. For a file matching `.seed/issues/*/issues/*.md`, also regenerates `.seed/issues/INDEX.md` (shells out to `node .seed/scripts/seed-index.mjs`, since that script's own concern is file I/O, not JSON parsing). Best-effort, but not silent: a failure to even `import()` prettier/eslint means the tool isn't installed — an environment fault, distinct from the tool running and still failing on a particular file's content (a genuinely best-effort, silently-swallowed case) — and returns a `systemMessage` naming `npm run setup`. See `runBestEffortStep` in `.claude/hooks/lib/format-and-index.mjs`.

**`bash-noise-trim.mjs`** (`PreToolUse`, matcher `Bash`) — for a noisy, unpiped `npm (run) test|build`/`vitest`/`jest`/`tsc` command, rewrites it to append `2>&1 | tail -n 150` so its output doesn't flood the transcript.

**`seed-new-issue-context.mjs`** (`PreToolUse`, matcher `Bash`) — for an about-to-run `seed-new-issue.mjs`/`npm run seed:new-issue` invocation, returns `.seed/agents/docs/issue-tracker.md`'s own bullet about it as `additionalContext` — never blocking or rewriting the command, since discoverability at the point of use (not enforcement) is its whole job. Reads the bullet from the doc file itself rather than duplicating its text, so the two can't drift apart.

**`unbounded-find-guard.mjs`** (`PreToolUse`, matcher `Bash`) — denies a `find` invocation with no scoped path (absent, `/`, `.`, or a bare drive letter) or no `-maxdepth`/`-prune`, pointing at the Glob tool instead. Bash's own timeout doesn't reliably kill such a command's process tree on Windows/Git Bash, so an unscoped or unbounded `find` can outlive the timeout as an orphaned process; see `.seed/issues/harness-hardening/issues/41-guard-against-unbounded-filesystem-scan-commands-before-they-run.md`.

**`regen-index-after-merge.mjs`** (`PostToolUse`, matcher `Bash`) — after a Bash command matching `git merge`/`pull`/`rebase` runs, regenerates `.seed/issues/INDEX.md` (see "Keeping `INDEX.md` current" below) so it doesn't sit stale until the next ticket claim or issue-file edit. Best-effort, silent either way — nothing about a regen failure here is actionable mid-turn.

**`report-gate-failure.mjs`** — not wired to an event directly; `run-quality-gate.mjs` calls its pure `buildGateFailureDecision(stepName, output)` function directly (see "`Stop`" below) rather than shelling out to this CLI wrapper. The wrapper itself stays useful for a project whose `Stop` gate is still a shell command chain rather than `run-quality-gate.mjs`'s step runner: pipe the chain's captured failure text into it (only on failure) to build the same blocking decision JSON, reported generically as step `"checks"` since a shell chain doesn't know which of its steps failed by name.

**`run-quality-gate.mjs`** (`Stop`) — runs each step in `.claude/hooks/lib/quality-gate-steps.mjs`'s `GATE_STEPS` in order via `.claude/hooks/lib/quality-gate-runner.mjs`'s `runGateSteps`, stopping at the first failure. Prints `{}` if every step passes; on a failure, `.claude/hooks/lib/quality-gate-decision.mjs`'s `buildGateDecision` turns it into either a blocking decision (`report-gate-failure.mjs`'s `buildGateFailureDecision`, carrying only the failing step's own captured output — never the output of a step that already passed, and never a step that never ran) or, when `.claude/hooks/lib/foreign-claim.mjs`'s `findLiveForeignClaim` finds another session's live claim on the tree in `.seed/.sessions.json`, a non-blocking warning (`buildForeignClaimWarning`) naming that ticket instead. See "`Stop`" below.

**`seed-check-ticket-hook.mjs`** (`PostToolUse`, matcher `Write|Edit`, lives at `.seed/scripts/seed-check-ticket-hook.mjs` rather than `.claude/hooks/` since it's tracker-specific, not generic hook plumbing) — a second hook on the same event as `format-and-index.mjs`. Reads the tool call's own JSON payload from stdin and only acts when **this specific edit's new content** (`tool_input.new_string` for `Edit`, `tool_input.content` for `Write`) introduces a `Status: done` or `Status: resolved` line into a `.seed/issues/*/issues/*.md` file — an edit to an unrelated part of a file that's already in that state does not trigger it. On match, it runs `node .seed/scripts/seed-check-ticket.mjs <file>` (see `.seed/agents/docs/issue-tracker.md`) against the file as written; if that warns because an AC box is still unchecked, or because a `done` ticket has no `## Built` section, the hook returns `{"decision": "block", "reason": "<script output>"}`. `wontfix`/`superseded` are exempt from both checks and `resolved` from the Built one; a ticket with no `## Acceptance criteria` section (wayfinder-shaped tickets use `## Answer` instead) skips the box count. This was the proof-of-concept the rest of `.claude/hooks/` generalizes.

**`seed-session-hook.mjs`** (`Stop`, alongside the gate chain below; lives at `.seed/scripts/seed-session-hook.mjs` for the same reason as `seed-check-ticket-hook.mjs` — it's tracker-specific) — reads the binding `npm run seed:start` recorded for this `session_id` in `.seed/.sessions.json` and prints `{"systemMessage": "..."}`, never a blocking decision. Three cases: no binding at all → one nudge to run `seed:start` (recorded, so a session that legitimately owns no ticket hears it once); a binding whose ticket is still non-terminal → a reminder to run `seed:close`; anything else (ticket closed, ticket file gone) → silence. It warns rather than blocks by design: nothing forces `seed:start` to be run, so a forgotten start has to degrade to a nudge instead of a wall.

## `Stop`

Before Claude can end a turn, `node $CLAUDE_PROJECT_DIR/.claude/hooks/run-quality-gate.mjs` runs each named step in `.claude/hooks/lib/quality-gate-steps.mjs`'s `GATE_STEPS`, in order, stopping at the first failure:

```
lint               npm run lint
issue frontmatter  node .seed/scripts/seed-validate-issues.mjs
memory log         node .seed/scripts/seed-validate-memory.mjs
skills contract    node scripts/check-skills-contract.mjs
test:scripts       npm run test:scripts
```

This template ships as a single package with no `typecheck` or app-level `test` script yet. If you split code into `packages/*` sub-packages later, add `npm --prefix packages/<name> run typecheck` / `test` steps to `GATE_STEPS` (see "Reconfiguring").

`npm run test:scripts` runs `*.test.mjs` files under `scripts/lib`, `.seed/scripts/lib`, `.seed/ui`, and `.claude/hooks/lib` — your own code, empty until you add some. It never verifies seedling itself; `npm run test:scripts:consumer` does that, running the installed `seedling` package's own bundled suite (`scripts/run-consumer-tests.mjs`) — not wired into `GATE_STEPS`, since a frozen dependency can't change between one `npm install`/`seedling apply` and the next, so re-running it every turn buys nothing. Run it by hand (or from CI) whenever the installed version changes.

If a step fails, `run-quality-gate.mjs` prints `{"decision": "block", "reason": "<that step's own captured output>"}` — stopping the turn from ending and feeding only the failing step's own output back to Claude to fix, not the output of any step that already passed or one that never ran. This is the actual enforcement mechanism — `.claude/rules/seedling.md` alone is guidance Claude could in principle ignore; this hook can't be.

The one exception: `/orchestrate` (`.claude/skills/orchestrate/SKILL.md`) runs every subagent inside the orchestrating session's own worktree, so a subagent's half-finished work can fail the parent's gate on a tree the parent didn't break and can't safely fix mid-edit. Before falling back to `buildGateFailureDecision`, `run-quality-gate.mjs` resolves the current session id (from the `Stop` hook's stdin payload, falling back to `CLAUDE_CODE_SESSION_ID`/`CLAUDE_SESSION_ID`/`'local'` — the same resolution `seed-session-hook.mjs` uses) and checks `.seed/.sessions.json` for a **live foreign claim**: an entry under a different session id that names a ticket and has no `closedAt` yet. If one exists, the failure is reported once as `{"systemMessage": "..."}` naming that ticket instead of blocking. With no live foreign claim — including the common single-editor case, where the only claim on record is the caller's own — behaviour is unchanged from above.

`test:scripts` additionally sets `skipIfUnchanged: true` in `GATE_STEPS`. For a step carrying that flag, `quality-gate-executor.mjs`'s `makeExecuteStep` computes a signature (`.claude/hooks/lib/gate-step-cache.mjs`: the current `HEAD` SHA plus a hash of `git status --porcelain --untracked-files=all`) and compares it against the signature recorded the last time the step passed in this worktree, cached at `.seed/.gate-cache.json` (gitignored, alongside `.seed/.sessions.json` — so the cache is per-worktree, never shared). A match skips the actual command; any commit, stage, or working-tree change anywhere invalidates it, and a git error (no `.git`, e.g. a package install with no history) always re-runs rather than risk a false skip.

## Environment readiness

`npm run setup` (`scripts/setup.mjs`) is the single entry point for getting a checkout ready: it checks `process.version` against `.nvmrc`, printing platform-specific upgrade guidance (`nvm`/`nvm-windows`) and exiting non-zero if it's too old, then runs `npm install`.

The `session-start.mjs` hook above runs this same check (Node version plus an actual dependency-resolution probe) on every `SessionStart`, before Claude's first edit — the goal being that a checkout that isn't ready gets pointed at `npm run setup` while context is cheap, instead of two failures later in the turn: `format-and-index.mjs` silently skipping its work (fixed by that hook's own missing-tool reporting, above) and then the `Stop` gate hard-blocking with a raw `npm`/package-manager error at the point Claude has the least context left to interpret it.

`subagent-start.mjs` runs the identical check on every `SubagentStart` instead, for the same reason at a different boundary: a skill like `/orchestrate` spawns subagent after subagent into its own already-running session, and none of those spawns is a `SessionStart` — without this second hook, only the very first subagent's turn would ever get checked, by accident, via whatever the top-level session's own `SessionStart` happened to catch before `/orchestrate` was even invoked.

### Worktrees that inherit their parent's `node_modules`

Every implementation session runs in a worktree, and `EnterWorktree` creates it inside the main checkout (`.claude/worktrees/<slug>/`). A fresh worktree has no `node_modules` of its own, so Node's upward resolution walks past it and lands on the main checkout's — and the dependency probe passes. That is often correct: in a single-package repo whose `package-lock.json` is byte-identical to the owning checkout's, the inherited tree is exactly the right one, and installing a second copy per worktree would cost minutes and disk for nothing. It is wrong in two cases, which `planSessionStart` (`.claude/hooks/lib/session-start.mjs`) tells apart by comparing where `prettier` actually resolved (`probeDependencyOwner`) with the hook's own repo root:

- **The repo declares npm `workspaces`.** The hoisted workspace links in the owning checkout's `node_modules` are absolute paths into _that_ checkout's `packages/`, so a worktree that inherits them silently edits one copy of a package while importing another.
- **The branch's `package-lock.json` differs from the owner's.** A newly declared dependency fails with `MODULE_NOT_FOUND`; a bumped one runs at the parent's version.

On either detection both hooks run `npm install` in the worktree itself rather than only warning — an advisory nobody acts on leaves the wrong tree in place, silently — after announcing the worktree and the `node_modules` it resolved to (on stderr, which only `claude --debug` surfaces from a hook that exits 0 — the final `systemMessage` repeats the worktree and the inherited path either way). `installDependencies` (`.claude/hooks/lib/install-dependencies.mjs`) serialises the install behind an exclusive lock at `<worktree>/node_modules/.seed-install.lock` (holding the installing pid, so a lock left by a killed session is reclaimed rather than honoured forever), because `/orchestrate` spawns subagents concurrently and each spawn's `SubagentStart` would otherwise start its own install against the same tree. A spawn that can't take the lock doesn't wait: it emits the `npm run setup` advisory and returns. So does a failed install, or one attempted on a stale Node version — neither hook ever blocks a session or a spawn. Both hooks carry a `timeout` of 600 seconds in `.claude/settings.json` for this reason; Claude Code's default of 60 would kill the install partway. Once the install succeeds the worktree has its own tree, the resolution no longer crosses checkouts, and the check goes quiet on its own — in an `/orchestrate` batch the steady state is silence, not one line per subagent.

## Keeping `.seed/issues/INDEX.md` current

`INDEX.md` is fully generated (`seed-index.mjs` from the ticket files) and git-ignored, so it never conflicts on a merge — it just isn't touched by the merge itself, and would otherwise sit stale (reflecting pre-merge ticket state) until the next ticket claim or issue-file edit regenerates it. The `regen-index-after-merge.mjs` hook above closes that gap: it regenerates the file for real as soon as it sees a `git merge`/`pull`/`rebase` command.

## Reaping merged branches and worktrees

`npm run reap` (`scripts/reap.mjs`) removes local branches and worktrees whose commits are already ancestors of the default branch — safe by construction, since nothing merged can carry unmerged work. It determines the default branch from `origin/HEAD` (falling back to a local `main`/`master`, or `--default-branch=<name>` to override), and refuses to touch: the branch currently checked out, the default branch itself, anything not an ancestor of it, and any branch named in `PROTECTED_BRANCHES` in `scripts/lib/reap.mjs` (`template`, this repo's own release branch — see `scripts/release-template-branch.mjs`). Both the worktree removal and the branch delete go through git's own non-force commands (`git worktree remove` without `--force`, `git branch -d` not `-D`), so git's own safety checks are a second line of defence behind the ancestry check `reap.mjs` does itself. `--dry-run` prints the plan without removing anything.

## Manually verifying a hook's stdin/stdout wiring

There's no automated harness for hook wiring itself (only the pure decision functions in `.claude/hooks/lib/` are unit-tested) — verify a `.claude/hooks/*.mjs` CLI wrapper live in a session:

```bash
node -e "process.stdout.write(JSON.stringify({tool_input:{file_path:'.env'}}))" | node .claude/hooks/env-block.mjs
node -e "process.stdout.write(JSON.stringify({tool_input:{command:'npm test'}}))" | node .claude/hooks/bash-noise-trim.mjs
node -e "process.stdout.write(JSON.stringify({tool_input:{command:'find / -name x'}}))" | node .claude/hooks/unbounded-find-guard.mjs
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
- Four of the five `GATE_STEPS` re-run on every turn end regardless of what changed; only `test:scripts` skips via its own cache (see "`Stop`" above) when the worktree matches the last turn it passed on.
- `settings.local.json` (gitignored, personal permission allowlist) is separate from `settings.json` (committed, these hooks) — don't confuse the two when looking for this config.
