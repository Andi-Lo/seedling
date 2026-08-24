## Agent skills

### Issue tracker

Issues and specs live as markdown files under `.seed/<feature-slug>/` — the files are the tracker, not GitHub Issues, so don't reach for `gh issue` to find or close work. See `docs/agents/issue-tracker.md`.

### Domain docs

Single-context: `CONTEXT.md` + `docs/adr/` at the repo root. See `docs/agents/domain.md`.

## Code quality gates

Before considering any code change done, run from the repo root:

- `npm run format` — Prettier, fixes formatting in place
- `npm run lint` — ESLint, must pass with zero errors

Hooks are enforce via Claude Code hooks in `.claude/settings.json`:

- `PostToolUse` on `Write|Edit` runs `prettier --write` on the touched file, plus `eslint --fix` for `.ts`/`.mjs`/`.js` files.
- `Stop` runs `npm run lint`, `seed-validate-issues.mjs`, and `npm run test:scripts` before a turn can end, and blocks completion (feeding the error back) if any fail.

To change what's enforced (e.g. add tests to the `Stop` gate, drop the per-edit auto-fix, adjust the timeout), edit `.claude/settings.json` directly — see `docs/agents/quality-gate-hooks.md` for the exact commands and how they were verified. Run these gates yourself when working outside Claude Code (no hook coverage there).
