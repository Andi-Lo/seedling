---
Title: Orchestrate subagents don't verify the environment is set up before building
Status: done
Blocked by: none
---

## What to build

`/orchestrate` (`skills/orchestrate/SKILL.md`) spawns every subagent via the `Agent` tool inside its own session's worktree — never a new git worktree, never a new CLI session (Design §1 of `01-build-the-orchestrate-skill.md`, now closed). That means `SessionStart` — the hook that already verifies the Node version and that dependencies resolve, pointing at `npm run setup` otherwise (`.claude/hooks/session-start.mjs`) — never fires again once the orchestrator's own session has started: spawning a subagent isn't a session boundary, so nothing re-checks the environment before each subagent starts building.

In practice this is usually harmless (the orchestrator's own session already passed that check once, and every subagent shares its worktree), but there's no check at all if the top-level session's own `SessionStart` warning was missed, or if something changed the environment mid-run (e.g. a `package.json` edit from an earlier ticket in the batch that a later subagent's build depends on).

Add a `SubagentStart` hook (confirmed to exist and fire on every subagent spawn, distinct from `SessionStart` — see Claude Code's hooks reference) that runs the same check `session-start.mjs` already does, reusing `planSessionStart` from `.claude/hooks/lib/session-start.mjs` unchanged. `SubagentStart` can't block subagent creation (advisory only — `systemMessage` to Claude), which matches `session-start.mjs`'s own existing behavior; this isn't a new enforcement mechanism, just the same one firing at the point where it was silently not covering the orchestrator's actual bottleneck.

This belongs at the harness/hook layer, not inside `skills/orchestrate/SKILL.md` itself — the skill has no way to verify or fix the environment on its own behalf, and every other harness-coupled skill already gets this check for free via `SessionStart`. Add a one-line note to the skill's §1 pointing at this instead, so the delegation is documented rather than looking like an oversight.

## Acceptance criteria

- [x] `.claude/hooks/subagent-start.mjs` exists, wired to `SubagentStart` (no matcher) in `.claude/settings.json`, reusing `planSessionStart` from `.claude/hooks/lib/session-start.mjs`
- [x] `.claude/hooks/subagent-start.mjs` is added to `scripts/lib/dist-manifest.mjs`'s `copy` tier so it actually ships to consumer projects
- [x] `docs/agents/quality-gate-hooks.md` documents the new hook alongside `session-start.mjs`
- [x] `skills/orchestrate/SKILL.md` (and its `.claude/skills/` mirror) notes that per-subagent environment readiness is handled by this hook, not the skill itself
- [x] `npm run format` and `npm run lint` pass
- [x] `npm run test:scripts` passes
