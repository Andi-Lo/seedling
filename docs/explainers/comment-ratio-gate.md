# Comment-ratio gate

> Snapshot — written at `207d33b`, 2026-09-12. Living reference: `.seed/agents/docs/quality-gate-hooks.md`.

## Why

Agents write essays in code comments. The trigger was a 13-line block of ticket history and timing measurements above one line, `export const DEFAULT_STEP_TIMEOUT_MS`. The code-comments skill, the review Standards axis, and the writing rules all say not to do this, and all three failed, because they are advice. This gate is enforcement: a hook that refuses the edit.

## What

After every Write or Edit Claude Code makes to a `.mjs` or `.js` file, the hook re-reads the file and blocks the turn if any contiguous comment run of 6 or more lines is at least 3x longer than the code block it precedes. The block reason names the file, the line range, both counts, and the fix. Hand edits made outside Claude Code never reach a hook, so they are never gated. `SEED_SKIP_COMMENT_GATE=1` in the launching shell or in the gitignored `settings.local.json` `env` block bypasses the gate for that session, for the case where you ask Claude to write a long comment on purpose.

Out of scope: a per-file comment percentage. Measured against this repo, a flat 25% would block most of the library files, and the essay file itself measured 46%, so no threshold separates the two. The essay shape is local, so the metric is local.

Entry points: `.claude/hooks/comment-ratio-gate.mjs` (the hook), `planCommentRatioGate` in `.claude/hooks/lib/comment-ratio.mjs` (the decision), `.claude/hooks/lib/comment-ratio-config.mjs` (the knobs).

## How

Three pieces, the same split every hook in this repo uses:

- The wrapper reads the hook event from stdin, checks the bypass variable, re-reads the file from disk, and prints `{}` or a `block` decision.
- The pure function does all the deciding and is the unit-test seam.
- The config file is project-owned and never overwritten by a seedling apply, so a consumer can tune the threshold or add exemptions and keep them.

**The run-to-block ratio.** The scanner walks lines, gathering each contiguous run of comment lines, with blank lines allowed inside a run. For a run long enough to matter, it counts the code lines that follow through the end of the next brace-balanced block, so a function with internal blank lines gets its whole body as the denominator. A single `export const` line counts as one. If the run is 3x or more of that count, the file blocks. The first run in a file is always exempt, since it is the ownership header or the module JSDoc.

**Suffix matching for exemptions.** Claude Code hands hooks absolute paths; exemptions are written repo-relative. The function matches an exemption when the normalized path equals it or ends with it, so the caller never has to know the repo root. The final review caught this: the first version compared for equality and every exemption was silently dead in production.

**Re-read from disk, not from the tool input.** An essay split across two Edit calls would pass each edit in isolation. Reading the file after the edit lands catches the whole run.

**Why a sweep test.** The test suite runs the scanner over every `.mjs` under `.claude/` and `.claude/skills/seed/scripts/` and asserts the exact set that blocks. That set is five pre-existing essays, listed in harness-hardening ticket 49, kept as evidence rather than exempted. It also means any future comment that trips the rule fails the suite, not just the live hook.

## Key files

- `.claude/hooks/comment-ratio-gate.mjs`: hook wrapper, bypass, disk re-read.
- `.claude/hooks/lib/comment-ratio.mjs`: `planCommentRatioGate`, the scanner.
- `.claude/hooks/lib/comment-ratio-config.mjs`: `minRunLines`, `ratio`, `exemptFiles`.
- `.claude/hooks/lib/comment-ratio.test.mjs`: fixtures including the original essay from commit 78e382f, and the sweep.
- `.claude/settings.json`: registration in the `PostToolUse` `Write|Edit` group.
- `scripts/lib/dist-manifest.mjs`: what ships to consumers and in which tier.
- `.seed/agents/docs/quality-gate-hooks.md`: the operator's description.

## How to exercise it

Run the suite:

```bash
npm run test:scripts
```

Drive the hook by hand, the same way `quality-gate-hooks.md` documents for every hook. Create a file with a 13-line comment above one `export const`, then:

```bash
echo '{"tool_input":{"file_path":"<absolute path to that file>"}}' | node .claude/hooks/comment-ratio-gate.mjs
```

Expect a `{"decision":"block","reason":...}` line. Prefix the same command with `SEED_SKIP_COMMENT_GATE=1` and expect `{}`. Point it at any short-commented file and expect `{}`.

Live: in a Claude Code session on this branch, ask for a ten-line comment above a one-line constant. The edit is blocked and the reason tells the agent to shorten to the why.

To tune: edit the three values in the config file. To exempt a file for good: add its repo-relative path to `exemptFiles`.

## Concepts glossary

- **Config class**: a file seedling writes into a consumer once and never overwrites, so local edits survive `apply`. Listed in `CONFIG_OVERRIDES` in the manifest.
- **Copy tier**: a file seedling overwrites on every apply. The scanner and wrapper live here.
- **PostToolUse hook**: a Claude Code hook that runs after a tool call; returning a `block` decision feeds the reason back to the agent and fails the turn.

## Further reading

- `.seed/issues/comment-ratio-gate/spec.md`: the approaches weighed and the data behind rejecting a flat ratio.
- `.claude/skills/code-comments/SKILL.md`: the rule the gate enforces.
- Claude Code hooks reference: https://docs.anthropic.com/en/docs/claude-code/hooks
