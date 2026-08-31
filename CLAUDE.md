## Agent skills

### Issue tracker

Issues and specs live as markdown files under `.seed/<feature-slug>/` — the files are the tracker, not GitHub Issues, so don't reach for `gh issue` to find or close work. See `docs/agents/issue-tracker.md`.

### Pipeline

Work moves through phases: **grill** (`/grill-with-docs`) → **tickets** (`/to-spec`, `/to-tickets`) → **implement** (`/implement`) → **close**. `/implement` opens on `npm run seed:start` and ends on `npm run seed:close` — see "The start/close ritual" in `docs/agents/issue-tracker.md`.

### Findings during implementation

Something turns up while you're working a ticket. Ask: **would this problem still exist if this ticket had never been written?**

- **No** — it's a shortcoming of what you're delivering. Fix it in this ticket. That's ordinary review; don't open anything.
- **Yes** — it's pre-existing. Suggest a ticket rather than creating one — see "Does this need a ticket?" in `docs/agents/issue-tracker.md`. Once you agree (`npm run seed:new-issue`), either fix it now on the same branch and close it with `seed:close` (its own commit, its own trailer), or leave it `ready-for-agent` and move on.

Never append a finding to the ticket you're on, and never to a closed one — a closed ticket is a record, so anything found later is a new ticket that references it. Not worth mentioning in the PR description? Then it needs no ticket.

A ticket here is a **receipt, not a cycle**: two commands on the branch you're already on, never a fresh grill → spec → review → PR round.

This fork has an executable form: the user invokes `/fix "<bug description>"` (`skills/fix/SKILL.md`) on the branch, mid-ticket or post-close. It runs root cause → failing test → fix → verify and applies the recording rules above; a post-close fix of a closed ticket's own shortcoming commits with that ticket's `Ticket:` trailer, ticket file untouched. When a finding surfaces mid-turn without `/fix`, apply the same rules inline.

`docs/WORKFLOW.md` walks the whole pipeline end to end, for a human who needs the shape of it rather than the rule.

### Domain docs

Single-context: `CONTEXT.md` + `docs/adr/` at the repo root. See `docs/agents/domain.md`.

### Agent memory

`.seed/memory/log.jsonl` is an append-only log of lessons past sessions paid for — the mistake, dead-end, gotcha, or recipe too granular for `CONTEXT.md` or an ADR. `/remember` is its only write path, and every lesson names the feature it came from (or `*` for one that holds repo-wide); `seed:start` prints the claimed ticket's feature plus the repo-wide ones. Ships **inactive** — nothing is recorded or shown until `npm run seed:memory-state -- active`. See `docs/agents/memory.md`.

## Code quality gates

Before considering any code change done, run from the repo root:

- `npm run format` — Prettier, fixes formatting in place
- `npm run lint` — ESLint, must pass with zero errors

Adding a file under `.claude/hooks/`, `docs/agents/`, `docs/explainers/`, `scripts/`, `.seed/scripts/`, `.seed/ui/`, or `.seed/memory/`? Register it in `scripts/lib/dist-manifest.mjs` as part of the same change — `copy` ships it to consumer projects, `exclude` records why it stays here. A file in neither list fails `manifest-coverage.test.mjs`, and that runs last in the Stop gate, after `seed:close` has already committed.

Hooks are enforced via Claude Code hooks in `.claude/settings.json`:

- `PostToolUse` on `Write|Edit` runs `prettier --write` on the touched file, plus `eslint --fix` for `.ts`/`.mjs`/`.js` files.
- `Stop` runs `npm run lint`, `seed-validate-issues.mjs`, the Skill-set contract check, and `npm run test:scripts` before a turn can end, and blocks completion (feeding the error back) if any fail.

To change what's enforced (e.g. add tests to the `Stop` gate, drop the per-edit auto-fix, adjust the timeout), edit `.claude/settings.json` directly — see `docs/agents/quality-gate-hooks.md` for the exact commands and how they were verified. Run these gates yourself when working outside Claude Code (no hook coverage there).
