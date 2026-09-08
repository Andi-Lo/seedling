---
Title: Guard against unbounded filesystem-scan commands before they run
Status: done
Blocked by: none
---

## What to build

A user reported `find` commands like `find / -ipath "*tauri-plugin-dialog*permissions*" 2>/dev/null | head -30`
and `find "<worktree>\src-tauri" -iname "*dialog*permission*" -o -iname "*dialog*" -path "*gen*" 2>/dev/null | head -30`
still running 10+ minutes after `BASH_DEFAULT_TIMEOUT_MS`/`BASH_MAX_TIMEOUT_MS`
(`.claude/settings.json`) should have killed them, dragging down machine performance. Two upstream
causes, both confirmed against `anthropics/claude-code` issues (#3964, #26660, #25881, #45717,
#32183, #62165) and neither fixable from this repo: the CLI's own timeout enforcement is itself
unreliable, and even when it fires, killing the parent `bash.exe` on Windows/Git Bash doesn't
reliably kill the rest of a piped process tree — no process-group/job-object isolation, so each
stage of `find ... | head -30` can outlive the parent shell as an orphan. Ticket 37 hit the same
"Windows kill doesn't reap the tree" shape from the other side, inside this repo's own `Stop`-gate
`execSync` calls, and landed a tree-aware kill there — but that fix only covers commands _this
repo_ spawns (the five `GATE_STEPS`), not an arbitrary `Bash` tool call the agent issues, which is
what the report is about.

Since the kill mechanism itself lives in the Claude Code CLI, not here, the only lever this repo
has is stopping the expensive command before it starts: a new `PreToolUse` hook on the `Bash`
matcher, following the existing `.claude/hooks/env-block.mjs` / `.claude/hooks/ticket-creation-guard.mjs`
pattern (pure decision function in `.claude/hooks/lib/`, thin CLI wrapper reading
`tool_input.command` from stdin, `{hookSpecificOutput: {hookEventName: 'PreToolUse',
permissionDecision: 'deny', permissionDecisionReason: '...'}}` to block). Claude's own system
prompt already says to prefer the Glob tool over shelling out to `find`; nothing in this repo
currently enforces that preference, and the two reported commands are exactly the shape Glob
already covers (`**/*dialog*permission*`-style patterns) at no process-spawn cost at all, since
Glob never touches a subprocess or a timeout in the first place.

Three approaches for what the hook does once it recognizes a risky `find`:

- **Hard-block, guide to Glob.** Deny the tool call outright (same `permissionDecision: 'deny'`
  shape as `env-block.mjs`), with `permissionDecisionReason` naming the Glob tool as the
  replacement. The only approach that actually prevents the orphan, at the cost of false positives
  on a `find` invocation that's legitimately scoped and fast — the agent has to rephrase or fall
  back to a narrower command.
- **Warn-and-allow.** Return `{systemMessage: '...'}` (the `seed-session-hook.mjs` /
  `regen-index-after-merge.mjs` pattern) nudging toward Glob but let the command run. Never blocks
  a legitimate use, at the cost of not solving the reported problem at all — the risky command
  still executes and can still orphan.
- **Auto-rewrite.** Rewrite the command in place (the `bash-noise-trim.mjs` `permissionDecision:
'allow'` + `updatedInput` pattern) to inject scoping, e.g. append `-maxdepth N`. Keeps the
  command working with no agent involvement, at the cost of a heuristic guess at the "right" depth
  or path silently truncating a search that needed to go deeper — a wrong answer with no visible
  failure, worse than a loud block.

**Recommended: hard-block.** Warn-and-allow doesn't address the actual failure mode (a still-running
orphan); auto-rewrite trades a loud, fixable failure for a silent, wrong one. A block matches the
severity precedent already set by `env-block.mjs` (deny outright, no `--force` escape hatch) for an
operation this repo has already decided shouldn't happen, and Glob is a real, available replacement
for the exact pattern in both reported commands — this isn't asking the agent to do something
harder, just to use the tool the system prompt already tells it to prefer. `deny` is used
unconditionally, matching every other `PreToolUse` hook in this repo (none of which use Claude
Code's `ask` decision) — no permission-prompt escape hatch for an operation already decided against.

Scoped to `find` only for this ticket — it's the shape actually reported and reproduced. Other
recursive scans (`grep -r /`, `ls -R /`, `dir /s`) have a narrower, well-understood failure mode
(slow output, not a surviving orphan subprocess) that doesn't match the process-tree-orphan problem
this ticket exists for; revisit as a follow-up ticket if the same orphan pattern is reported against
a different command.

**Detection heuristic.** Both reported commands ran 10+ minutes; one had no path argument at all
(`find /`), the other was scoped to a subdirectory (`.../src-tauri`) but still hung, with no
`-maxdepth` in either — so path-scoping alone isn't sufficient. Deny when the command invokes `find`
(case-sensitive — `Find`/`FIND` on Windows isn't the same risk surface) AND either (a) the first
path argument is absent, `/`, `.` at what looks like a drive/repo root, or a bare drive letter
(`C:\`, `I:\`), OR (b) no `-maxdepth`/`-prune` flag appears anywhere in the command. Condition (b)
alone is broad — it denies a lot of otherwise-fine scoped searches that happen to omit
`-maxdepth` — but matches the subdirectory-scoped report, which had no depth bound either.

## Acceptance criteria

- [x] A new `.claude/hooks/lib/unbounded-find-guard.mjs` pure decision function implements the
      detection heuristic above and a thin CLI wrapper `.claude/hooks/unbounded-find-guard.mjs`
      reads `tool_input.command` from stdin and returns a `deny` decision with a reason pointing
      at the Glob tool, matching `env-block.mjs`'s shape
- [x] A scoped, bounded `find` (e.g. `find ./src -maxdepth 2 -name '*.ts'`) is not denied
- [x] Both commands from the report — pinned verbatim as regression-test fixtures in
      `.claude/hooks/lib/unbounded-find-guard.test.mjs` — are denied by the new hook:
      `find / -ipath "*tauri-plugin-dialog*permissions*" 2>/dev/null | head -30` and
      `find "<worktree>\src-tauri" -iname "*dialog*permission*" -o -iname "*dialog*" -path "*gen*" 2>/dev/null | head -30`
- [x] The hook is wired into `.claude/settings.json`'s `PreToolUse` `Bash` matcher entries,
      alongside the existing `bash-noise-trim.mjs` entry
- [x] `.claude/hooks/lib/unbounded-find-guard.test.mjs` unit-tests the decision function directly
      (`node:test`, the `bash-noise-trim.test.mjs` pattern), not just live-fired
- [x] The new `.claude/hooks/unbounded-find-guard.mjs`, `.claude/hooks/lib/unbounded-find-guard.mjs`,
      and `.claude/hooks/lib/unbounded-find-guard.test.mjs` are added to
      `scripts/lib/dist-manifest.mjs`'s `copy`/`exclude` tiers (`.claude/hooks` is a
      `MONITORED_DIRECTORIES` entry — `manifest-coverage.test.mjs` fails the build if a new file
      there isn't added to `copy` or `exclude` by hand)
- [x] `docs/agents/quality-gate-hooks.md`'s `.claude/hooks/` scripts list gains an entry for the
      new hook, matching the existing one-line-per-hook format
- [x] `npm run format`, `npm run lint`, and `npm run test:scripts` stay green
