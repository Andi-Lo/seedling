# Quality gate hooks

Prettier/ESLint/typecheck ([see `CLAUDE.md`](../../CLAUDE.md#code-quality-gates)) are enforced inside Claude Code via two hooks in `.claude/settings.json`, rather than a git pre-commit hook or CI (neither exists yet for this repo).

## What's configured

**`PostToolUse` on `Write|Edit`** — after Claude writes or edits a file, runs:

```
prettier --write --ignore-unknown <file>
eslint --fix <file>   # only for .ts/.mjs/.js files
```

Also, for a file matching `.scratch/issues/*/issues/*.md`, regenerates `.scratch/issues/INDEX.md` (`node .scratch/scripts/scratch-index.mjs`) — see `docs/agents/issue-tracker.md`. Same silent/best-effort treatment.

Silent, best-effort (`2>/dev/null`) — keeps individual edits clean without blocking anything.

**`Stop`** — before Claude can end a turn, runs:

```
npm run lint
node .scratch/scripts/scratch-validate-issues.mjs
npm run test:scripts
```

This template ships as a single package with no `typecheck` or app-level `test` script yet. If you split code into `packages/*` sub-packages later, add `npm --prefix packages/<name> run typecheck` / `test` calls back into the chain below (see "Reconfiguring").

If any step fails, the hook returns `{"decision": "block", "reason": "<failure output>"}`, which stops the turn from ending and feeds the failure back to Claude to fix. This is the actual enforcement mechanism — `CLAUDE.md` alone is guidance Claude could in principle ignore; this hook can't be.

## Reconfiguring

Edit `.claude/settings.json` directly (see the `update-config` skill for hook schema details). Things you might want to change:

- **Drop the per-edit auto-fix** — remove the `PostToolUse` entry if you'd rather review formatting/lint diffs yourself before they're silently applied.
- **Loosen the `Stop` gate to a warning instead of a block** — drop the `decision: "block"` and just return `{"systemMessage": "..."}` so it's visible but non-blocking.
- **Scope the auto-fix to fewer files** — the `PostToolUse` command runs on any file Claude touches; add a path check (e.g. `case "$f" in src/*|scripts/*)`) if you want it narrower.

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
