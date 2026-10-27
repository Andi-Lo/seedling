## Agent skills

Harness docs live under `.seed/agents/docs/`; a project's own additions to any of them live at
the same filename under `docs/agents/`, read when present.

### Issue tracker

Issues and specs live as markdown files under `.seed/<feature-slug>/` — the files are the tracker, not GitHub Issues, so don't reach for `gh issue` to find or close work. See `.seed/agents/docs/issue-tracker.md`.

### Pipeline

Work moves through phases: **grill** (`/seed grill`) → **tickets** (`/seed spec`, `/seed tickets`) → **implement** (`/seed implement`) → **close**. `/seed implement` opens on `npm run seed:start` and ends on `npm run seed:close` — see "The start/close ritual" in `.seed/agents/docs/issue-tracker.md`.

### Findings during implementation

Something turns up while you're working a ticket. Ask: **would this problem still exist if this ticket had never been written?**

- **No** — it's a shortcoming of what you're delivering. Fix it in this ticket. That's ordinary review; don't open anything.
- **Yes** — it's pre-existing. Suggest a ticket rather than creating one — see "Does this need a ticket?" in `.seed/agents/docs/issue-tracker.md`. Once you agree (`npm run seed:new-issue`), either fix it now on the same branch and close it with `seed:close` (its own commit, its own trailer), or leave it `ready-for-agent` and move on.

Never append a finding to the ticket you're on, and never to a closed one — a closed ticket is a record, so anything found later is a new ticket that references it. Not worth mentioning in the PR description? Then it needs no ticket.

A ticket here is a **receipt, not a cycle**: two commands on the branch you're already on, never a fresh grill → spec → review → PR round.

This fork has an executable form: `/seed fix "<bug description>"` (`.claude/skills/seed/reference/fix.md`), invoked on the branch by the user or by the agent — a Batch review finding included — mid-ticket or post-close. It runs root cause → failing test → fix → verify and applies the recording rules above; a post-close fix of a closed ticket's own shortcoming commits with that ticket's `Ticket:` trailer, ticket file untouched. When a finding surfaces mid-turn without `/seed fix`, apply the same rules inline.

`.seed/agents/docs/WORKFLOW.md` walks the whole pipeline end to end, for a human who needs the shape of it rather than the rule.

### Code Comments

Do NOT add explanatory comments, docstrings, or narrative text unless code intent is completely non-obvious or addresses a tricky edge case.
USE clean code principles like explaining function and variable names, so that comments become redundant.

DO NOT write comments that explain the transition of code state A to code state B.
Use only comments that explain the current state if NECESSARY, reason about if this is a complex part of code or can be understood well.
QUESTION yourself if this piece of code could be written more clear and in a way that makes the comment obsolete,
e.g. by using precise variable naming, call hirarchy and software design principles.

Write comments for a senior engineer who already knows the language.

Avoid extensive abbrivations just to cut comments in length or to reach a character gate limit.

### Domain docs

Single-context: `CONTEXT.md` + `docs/adr/` at the repo root. See `.seed/agents/docs/domain.md`. Writing or editing a `.md` file? `.seed/agents/docs/writing.md` says which document owns what.

### Agent memory

`.seed/memory/log.jsonl` is an append-only log of lessons past sessions paid for — the mistake, dead-end, gotcha, or recipe too granular for `CONTEXT.md` or an ADR. `/seed remember` is its only write path, and every lesson names the feature it came from (or `*` for one that holds repo-wide); `seed:start` prints the claimed ticket's feature plus the repo-wide ones. Ships **inactive** — nothing is recorded or shown until `npm run seed:memory-state -- active`. See `.seed/agents/docs/memory.md`.

## Code quality gates

Before considering any code change done, run from the repo root:

- `npm run format` — Prettier, fixes formatting in place
- `npm run lint` — ESLint, must pass with zero errors

Every hook runs through `seed.mjs hook <Event>`, one entry per event in `.claude/settings.json`:

- `PostToolUse` on `Write|Edit` formats the touched file with the project's own Prettier and fixes it with its own ESLint, and blocks a `.mjs`/`.js` edit whose comment run is disproportionate to the code under it (the comment-ratio gate; `SEED_SKIP_COMMENT_GATE=1` bypasses it for a session).
- `Stop` runs the built-in checks, `seed.mjs validate`, `seed.mjs validate-memory` and the bundle contract check `seed.mjs check-bundle`, then the steps in `.seed/config.json`: `npm run lint` and `npm run test:scripts`. It blocks completion (feeding the error back) if any fail. `seed close` runs the same gate before it commits.

To change what's enforced (add a gate step, tune the comment-ratio thresholds or the structural limits), edit `.seed/config.json`; a key it omits takes the bundle's default — see `.seed/agents/docs/quality-gate-hooks.md`. Run these gates yourself when working outside Claude Code (no hook coverage there).
