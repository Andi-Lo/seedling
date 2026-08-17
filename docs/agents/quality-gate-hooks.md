# Quality gate hooks

Prettier/ESLint/typecheck ([see `CLAUDE.md`](../../CLAUDE.md#code-quality-gates)) are enforced inside Claude Code via hooks in `.claude/settings.json`, rather than a git pre-commit hook or CI (neither exists yet for this repo).

## What's configured

**`PostToolUse` on `Write|Edit`** — after Claude writes or edits a file, runs:

```
prettier --write --ignore-unknown <file>
eslint --fix <file>   # only for .ts/.mjs/.js files
```

Also, for a file matching `.seed/issues/*/issues/*.md`, regenerates `.seed/issues/INDEX.md` (`node .seed/scripts/seed-index.mjs`) — see `docs/agents/issue-tracker.md`. Same silent/best-effort treatment.

Silent, best-effort (`2>/dev/null`) — keeps individual edits clean without blocking anything.

**`PostToolUse` on `Write|Edit`, ticket AC/status gate** — a second hook on the same event, `node .seed/scripts/seed-check-ticket-hook.mjs`, reads the tool call's own JSON payload from stdin. It only acts when **this specific edit's new content** (`tool_input.new_string` for `Edit`, `tool_input.content` for `Write`) introduces a `Status: done` or `Status: resolved` line into a `.seed/issues/*/issues/*.md` file — an edit to an unrelated part of a file that's already in that state (e.g. one of the pre-existing drifted tickets) does not trigger it. On match, it runs `node .seed/scripts/seed-check-ticket.mjs <file>` (see `docs/agents/issue-tracker.md`) against the file as written; if that warns because an AC box is still unchecked, the hook returns `{"decision": "block", "reason": "<script output>"}`, same-turn feedback that stops the turn from ending until the boxes are checked or `Status` is set back to a non-terminal value. `wontfix`/`superseded` are exempt, as are tickets with no `## Acceptance criteria` section (wayfinder-shaped tickets use `## Answer` instead).

**`Stop`** — before Claude can end a turn, runs:

```
npm run lint
node .seed/scripts/seed-validate-issues.mjs
npm run test:scripts
```

This template ships as a single package with no `typecheck` or app-level `test` script yet. If you split code into `packages/*` sub-packages later, add `npm --prefix packages/<name> run typecheck` / `test` calls back into the chain below (see "Reconfiguring").

If any step fails, the hook returns `{"decision": "block", "reason": "<failure output>"}`, which stops the turn from ending and feeds the failure back to Claude to fix. This is the actual enforcement mechanism — `CLAUDE.md` alone is guidance Claude could in principle ignore; this hook can't be.

## Reconfiguring

Edit `.claude/settings.json` directly (see the `update-config` skill for hook schema details). Things you might want to change:

- **Drop the per-edit auto-fix** — remove the `PostToolUse` entry if you'd rather review formatting/lint diffs yourself before they're silently applied.
- **Loosen the `Stop` gate to a warning instead of a block** — drop the `decision: "block"` and just return `{"systemMessage": "..."}` so it's visible but non-blocking.
- **Scope the auto-fix to fewer files** — the `PostToolUse` command runs on any file Claude touches; add a path check (e.g. `case "$f" in src/*|scripts/*)`) if you want it narrower.
- **Loosen the ticket AC/status gate to a warning** — edit `seed-check-ticket-hook.mjs`'s catch branch to print `{"systemMessage": reason}` instead of `{"decision": "block", "reason": reason}`, or remove its `PostToolUse` entry entirely to drop the check. To also require it on plain `Status:` edits that don't happen through a scoped `Edit`/`Write` (e.g. a Bash `sed`), you'd need a separate check in the `Stop` gate — not currently wired.

After editing, validate the JSON and that the hook is wired to the right event/matcher:

```bash
python3 -m json.tool .claude/settings.json > /dev/null && echo "valid json"
jq -e '.hooks.PostToolUse[] | select(.matcher == "Write|Edit") | .hooks[] | select(.type == "command") | .command' .claude/settings.json
jq -e '.hooks.Stop[0].hooks[] | select(.type == "command") | .command' .claude/settings.json
```

Then reload the hook config in-session with `/hooks` (settings.json changes aren't picked up automatically mid-session).

## Caveats

- Only active inside Claude Code — running `git commit` from a plain terminal, or another tool entirely, bypasses these. Run `npm run format && npm run lint && npm run typecheck` manually in that case.
- The `Stop` hook re-runs on every turn end, including turns with no code changes. Fine for this repo's size; worth revisiting if lint/typecheck get noticeably slower as the codebase grows.
- `settings.local.json` (gitignored, personal permission allowlist) is separate from `settings.json` (committed, these hooks) — don't confuse the two when looking for this config.
