# Issue tracker: Local Markdown

Issues and specs (you may know a spec as a PRD) for this repo live as markdown files under `.seed/`, which is a self-contained, drop-in bundle: `.seed/issues/` (the tracker data), `.claude/skills/seed/scripts/` (validate/index/new-issue tooling), and `.claude/skills/seed/scripts/ui/` (the local browser viewer) — copy the whole `.seed/` directory into another repo to bring the tracker with it.

## Conventions

- One feature per directory: `.seed/issues/<feature-slug>/`
- The spec is `.seed/issues/<feature-slug>/spec.md`
- Implementation issues are one file per ticket at `.seed/issues/<feature-slug>/issues/<NN>-<slug>.md`, numbered from `01` — never a single combined tickets file. The number is identity (it's in the filename, every `Ticket:` trailer, and `seed:start #N`) and is never renumbered or sub-numbered (`01a`); execution order comes entirely from `Blocked by:` below, and `/implement` works a Batch's tickets in that dependency order, not filename order. A prerequisite discovered after the rest of a batch is already ticketed gets the next number plus `--blocks` (see below) — the append-and-block move, not a renumber.
- Every issue file opens with a fixed frontmatter block, fields in this exact order:

  ```
  ---
  Title: <human title, no number prefix — the filename already has the number>
  Status: <needs-triage|needs-info|ready-for-agent|ready-for-human|wontfix|done|resolved|superseded|claimed — see triage-labels.md>
  Blocked by: <none, or free text naming the blocking ticket(s)>
  ---
  ```

  Parsed as plain `Key: value` lines (split on the first `:`), not real YAML — titles routinely contain backticks and colons that would need escaping under strict YAML. One exception: `Title` and `Blocked by` must not contain `": "` (colon followed by a space) — GitHub auto-renders any `---`/`---`-fenced file as a YAML front-matter preview, and that specific pattern breaks its parser (`Error in user YAML: mapping values are not allowed in this context`). `seed-validate-issues.mjs` and `seed-new-issue.mjs` both enforce this; bare colons and backticks elsewhere are still fine. No `# H1` heading in the body; `Title:` is the single source of truth.

- `.claude/skills/seed/scripts/tracker/validate/validate.mjs` checks every issue file's frontmatter (field presence, order, valid `Status:` value), plus the `Blocked by:` edges within each feature — a `#NN`/`NN` reference to a ticket number that doesn't exist in that feature, and a dependency cycle (free-text `Blocked by:` values are left alone) — and runs in the `Stop` gate alongside lint/typecheck — a malformed header or a broken edge fails the turn the same way a lint error would.
- `.claude/skills/seed/scripts/tracker/validate/check-ticket.mjs <path>` checks a single ticket's `Status:` against its `## Acceptance criteria` checkboxes, warning when `Status:` is `done`/`resolved` but a box is still unchecked. Wired into a `PostToolUse` hook that blocks the specific edit that introduces the mismatch — see `.seed/agents/docs/quality-gate-hooks.md`.
- `npm run seed:new-issue -- <feature-slug> <title> [--status <status>] [--blocked-by <text>] [--blocks <NN,NN>] [--type <research|prototype|grilling|task>]` scaffolds a new issue with the frontmatter already correctly positioned and auto-numbered. Omitting `--type` scaffolds the `to-tickets` body shape (`## What to build` / `## Acceptance criteria`); passing it scaffolds the wayfinder body shape (`Type:` line, `## Question`) — see `.seed/agents/docs/wayfinding.md` for the type-derived `Status:` default. Prefer it over hand-writing a new issue file. The command line only ever carries frontmatter fields — the body is always written afterward with `Write`/`Edit` against the file the command just created, never passed through argv or a shell heredoc.
- `--blocks <NN,NN>` is the late-prerequisite move: it creates the new issue as usual, then rewrites `Blocked by:` on each listed issue in the same feature to add the new one — appending to an existing list, replacing a bare `none`. Symmetric with `--blocked-by`, but pointed the other direction (this new issue blocks them, rather than being blocked by them). Refuses (nothing written) if any listed number doesn't exist in the feature, or is already terminal (`done`/`resolved`/`wontfix`/`superseded`).
- `.claude/skills/seed/scripts/tracker/authoring/draft.mjs <title>` (`npm run seed:draft -- "<title>"`) captures a **Draft** — see `CONTEXT.md` — at `.seed/issues/drafts/issues/NN-<slug>.md`: frontmatter only, fixed `Status: needs-triage` / `Blocked by: none`, no body, no feature slug to choose. It creates `.seed/issues/drafts/` on first use unconditionally, unlike `seed-new-issue.mjs`, which errors when the target feature dir doesn't exist. `drafts` is an ordinary feature directory to the rest of the tooling — `seed-index.mjs` lists it in `INDEX.md` like any other — but Drafts are exempt from the claim/close ritual below: never claimed, never closed, never named in a `Ticket:` trailer, and carry no promote linkage back from whatever reads them (`/explore-spec`, `/grill-with-docs`). Deleted freely with `rm`/`git rm`, no seed script involved. `drafts/` has no `spec.md` — capture is zero-decision by definition, so there's no founding record to write.
- A `## Blocked by` H2 section further down in the body (where present) is free-text rationale for the terse frontmatter value above it — kept for context, not re-parsed by tooling.
- Comments and conversation history append to the bottom of the file under a `## Comments` heading.
- A spec or ticket citing an earlier one, `.seed/.local/INDEX.md`'s generated rollup, and the `State:`/`Effort`/`Area` distinction on a feature's founding record are all reference read only occasionally — see `.seed/agents/docs/tracker-internals.md`. `INDEX.md` lists each feature's open tickets in dependency order (blockers first, numeric as the tie-break), via `topologicalOrder` in `.claude/skills/seed/scripts/tracker/tracker.mjs` — not filename order, so a late prerequisite shows up ahead of the tickets it now blocks.

## The start/close ritual

Work on a ticket opens and closes with one command each. Neither is optional-but-nagged: nothing forces `seed:start` to run, and the `Stop` gate only warns when it hasn't (see `.seed/agents/docs/quality-gate-hooks.md`).

```bash
npm run seed:start -- .seed/issues/<feature>/issues/NN-<slug>.md
```

Sets `Status: claimed`, regenerates `INDEX.md`, and records a session-to-ticket binding in `.seed/.local/sessions.json` (gitignored, machine-local). Prints the pipeline position — `grill -> tickets -> [implement] -> close`. Refuses a ticket that already carries a terminal `Status:`, and refuses to bind a claim at all from the repository's **main** worktree — implementation work belongs in a worktree carved out for the batch (`.seed/agents/docs/WORKFLOW.md`'s Phase 3) — bypassed only by `SEED_ALLOW_MAIN_WORKTREE=1`, deliberately an environment variable rather than a flag. Running it twice on the same ticket is a no-op plus a re-bind. A session holds one claim at a time: while its bound ticket is open, claiming a different one is refused, naming the open ticket — close it first, so a Batch never loses a ticket's binding and the claim-time baseline its close stages from. When agent memory is active, the output ends with a `memory:` block — a digest of prior lessons recorded for the ticket's feature (see `.seed/agents/docs/memory.md`).

```bash
npm run seed:close -- .seed/issues/<feature>/issues/NN-<slug>.md [--status <status>] [--message <subject>] [--note-file <path>]
```

Verifies the acceptance criteria with `seed-check-ticket.mjs`, sets the terminal `Status:`, regenerates `INDEX.md`, stages the work, and commits — with a `Ticket: <path>` trailer, the only thing tying a commit back to the ticket it closed. Staging is scoped to what changed since the ticket's claim, not `git add -A` — see `.seed/agents/docs/tracker-internals.md` for the staging and foreign-claim mechanics, and for what to do if a close fails partway through its git step.

- `--status` defaults to `done`; it accepts any terminal status (`done`, `resolved`, `wontfix`, `superseded`). `wontfix`/`superseded` are exempt from the acceptance-criteria check, matching the gate above.
- `done` also requires a non-empty `## Built` section (below); `resolved`, `wontfix`, and `superseded` close without one. The `PostToolUse` ticket-check hook blocks a hand edit that sets `Status: done` on a ticket without it, the same way it blocks one with an unticked box.
- Before committing, it runs the quality gate — the built-in checks, then the steps in `.seed/config.json` — and refuses the close, restoring the `Status:` line, if a step fails.
- After committing, it runs the structural check (`npm run seed:check-structure`) and prints its warnings — a folder holding more files added on this branch than its limit, or a new top-level folder — without refusing the close. Limits and exempt folders live under `structure` in `.seed/config.json`, which the project owns; the Batch review is where an unresolved warning blocks.
- `--message` defaults to the ticket's `Title`.
- `--note-file <path>` is the single flag for a **Closure note** (see `CONTEXT.md`): writes the file's contents into the ticket's `## Comments` section and splits the closure into its own commit, because those are one signal, not two decisions. Without it, everything bundles into one commit, which is what the overwhelming majority of closures should do. Pass a file, never inline text — see `.seed/agents/docs/tracker-internals.md` for why.

## The Built section

A ticket closing `done` carries a `## Built` section, written before `seed:close`, after `## Acceptance criteria`. It lists:

- each file the ticket created, with the convention its placement follows;
- the entry points and seams it added;
- any ticket the Batch split off or added while working this one, by number;
- any placement decision, with its reason.

```markdown
## Built

- `.claude/skills/seed/scripts/tracker/start/ritual-fixture.mjs` — tracker library tests, beside the suites that share it; the scratch-repository fixture.
- Entry point: `seed:start` refuses a second open claim, via `openClaimRefusal` in `.claude/skills/seed/scripts/tracker/start/claim-refusals.mjs`.
- Seam: the ritual run end to end in a scratch repository (`seed-batch-ritual.test.mjs`).
- Added #06 (`--blocks 03`): the session store needed its own slice.
```

A closed ticket is a record, so its Built section stays as it was at close. A fix made after close — typically from the Batch review, through `/fix` — commits with that ticket's `Ticket:` trailer, and its commit body states what it changed in Built terms. A ticket's ledger entry is its Built section plus the later commits carrying its `Ticket:` trailer (`git log --grep='Ticket: <ticket path>'`).

A Batch's ledger entries, read in the order its tickets closed, are its ledger: what exists, where, and why, for the next ticket and the Batch review. Each part is committed, so the ledger survives compaction, a new session, or another machine.

## Does this need a ticket?

Ticket creation is the user's call, not yours. Never run `npm run seed:new-issue` on your own judgment — with one exception.

**In-scope re-planning during a Batch.** Work that would not exist without the spec the Batch is delivering is in scope. A running Batch may split one of its tickets or add a prerequisite for that work without asking: `seed:new-issue` takes the next free number, `--blocks` points it at the tickets it must precede, and a split narrows the original ticket's acceptance criteria. Record each in the discovering ticket's `## Built` section and report it at the end of the Batch. Anything that would exist without the spec is out of scope and follows the rest of this section.

Suggest a ticket when you notice work worth tracking: something substantial, or a decision a future reader would want the reasoning behind. Create it only once the user agrees, or asks for one directly. Default to no ticket until then.

Ask: **would you write acceptance criteria for this, or fix it and move on?** That decides whether to suggest a ticket — not whether to create one.

A small, self-contained change needs neither a ticket nor a suggestion — a UI tweak, a wording fix, a diagram redraw lands as a plain commit, no `Ticket:` trailer.

This governs only whether to open a ticket — not whether or when to commit.

## When a skill says "publish to the issue tracker"

Create a new file under `.seed/issues/<feature-slug>/` (creating the directory if needed) — prefer `npm run seed:new-issue -- <feature-slug> <title>` (flags in Conventions above) over hand-writing one.

## When a skill says "fetch the relevant ticket"

Read the file at the referenced path. The user will normally pass the path or the issue number directly.
