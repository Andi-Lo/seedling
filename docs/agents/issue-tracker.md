# Issue tracker: Local Markdown

Issues and specs (you may know a spec as a PRD) for this repo live as markdown files under `.seed/`, which is a self-contained, drop-in bundle: `.seed/issues/` (the tracker data), `.seed/scripts/` (validate/index/new-issue tooling), and `.seed/ui/` (the local browser viewer) — copy the whole `.seed/` directory into another repo to bring the tracker with it.

## Conventions

- One feature per directory: `.seed/issues/<feature-slug>/`
- The spec is `.seed/issues/<feature-slug>/spec.md`
- Implementation issues are one file per ticket at `.seed/issues/<feature-slug>/issues/<NN>-<slug>.md`, numbered from `01` — never a single combined tickets file
- Every issue file opens with a fixed frontmatter block, fields in this exact order:

  ```
  ---
  Title: <human title, no number prefix — the filename already has the number>
  Status: <needs-triage|needs-info|ready-for-agent|ready-for-human|wontfix|done|resolved|superseded|claimed — see triage-labels.md>
  Blocked by: <none, or free text naming the blocking ticket(s)>
  ---
  ```

  Parsed as plain `Key: value` lines (split on the first `:`), not real YAML — titles routinely contain backticks and colons that would need escaping under strict YAML. One exception: `Title` and `Blocked by` must not contain `": "` (colon followed by a space) — GitHub auto-renders any `---`/`---`-fenced file as a YAML front-matter preview, and that specific pattern breaks its parser (`Error in user YAML: mapping values are not allowed in this context`). `seed-validate-issues.mjs` and `seed-new-issue.mjs` both enforce this; bare colons and backticks elsewhere are still fine. No `# H1` heading in the body; `Title:` is the single source of truth.

- `.seed/scripts/seed-validate-issues.mjs` checks every issue file's frontmatter (field presence, order, valid `Status:` value) and runs in the `Stop` gate alongside lint/typecheck — a malformed header fails the turn the same way a lint error would.
- `.seed/scripts/seed-check-ticket.mjs <path>` checks a single ticket's `Status:` against its `## Acceptance criteria` checkboxes, warning when `Status:` is `done`/`resolved` but a box is still unchecked. Wired into a `PostToolUse` hook that blocks the specific edit that introduces the mismatch — see `docs/agents/quality-gate-hooks.md`.
- `.seed/scripts/seed-new-issue.mjs <feature-slug> <title> [--status <status>] [--blocked-by <text>] [--type <research|prototype|grilling|task>]` scaffolds a new issue with the frontmatter already correctly positioned and auto-numbered. Omitting `--type` scaffolds the `to-tickets` body shape (`## What to build` / `## Acceptance criteria`); passing it scaffolds the wayfinder body shape (`Type:` line, `## Question`) with the type-derived `Status:` default described below. Prefer it over hand-writing a new issue file.
- `.seed/scripts/seed-draft.mjs <title>` (`npm run seed:draft -- "<title>"`) captures a **Draft** — see `CONTEXT.md` — at `.seed/issues/drafts/issues/NN-<slug>.md`: frontmatter only, fixed `Status: needs-triage` / `Blocked by: none`, no body, no feature slug to choose. It creates `.seed/issues/drafts/` on first use unconditionally, unlike `seed-new-issue.mjs`, which errors when the target feature dir doesn't exist. `drafts` is an ordinary feature directory to the rest of the tooling — `seed-index.mjs` lists it in `INDEX.md` like any other — but Drafts are exempt from the claim/close ritual below: never claimed, never closed, never named in a `Ticket:` trailer, and carry no promote linkage back from whatever reads them (`/explore-spec`, `/grill-with-docs`). Deleted freely with `rm`/`git rm`, no seed script involved. `drafts/` has no `spec.md` — capture is zero-decision by definition, so there's no founding record to write.
- `.seed/scripts/seed-start.mjs <path>` and `.seed/scripts/seed-close.mjs <path>` open and close work on a ticket — see "The start/close ritual" below. Prefer them over hand-editing `Status:` and hand-assembling the closing commit.
- A `## Blocked by` H2 section further down in the body (where present) is free-text rationale for the terse frontmatter value above it — kept for context, not re-parsed by tooling.
- Comments and conversation history append to the bottom of the file under a `## Comments` heading.

## Specs are founding records

A `spec.md` records what was decided when its feature was founded — problem, solution, decisions made, what was rejected and why. It is immutable, like a closed ticket: written once, then read-only, even as the folder keeps taking new tickets.

Immutable means the record — the prose, and every decision in it. The frontmatter fence above it is bookkeeping, not record: `State:` was added to nine sealed specs when the field was introduced, and a later field would land the same way. Nothing in the body changes, then or ever.

A later ticket that diverges from its feature's spec cites the spec and states the divergence in its own body. Precedent: `.seed/issues/seed-ui/issues/10-board-view-grouped-by-status.md` cites the founding spec's rejected kanban layout and states why this ticket's narrower version is a different call. If triage accepts the divergence, the ticket's own text — or an ADR, for a decision that's hard to reverse or genuinely surprising — becomes the new decision record. The spec stays untouched.

This is the Effort/Area distinction (see `CONTEXT.md`) made mechanical. A grilling session (`/grill-with-docs` → `/to-spec` → `/to-tickets`) always produces a new Effort with a fresh spec. `seed:new-issue` straight into an existing feature, without a grill, is the legitimate no-grill path — but only for an Area, since an Effort seals once every ticket is terminal.

### `State:` frontmatter

A `spec.md` may open with the same `---`-fenced shape as an issue file, holding a single field:

```
---
State: <effort|area>
---
```

Parsed by the same `parseFrontmatter` issue files use — one parsing concept across the tracker. Written once at a feature's founding, never rewritten: it names which of the two kinds of feature this one is (see the State/Effort/Area terms in `CONTEXT.md`), not whether it has finished — that's derived from its tickets, below. `done` is deliberately not a valid value here; it can never be stored, only computed.

Tolerant by design: a `spec.md` with no `State:` line (every spec.md in this repo predated the field, until tracker-lifecycle/03 added it), or a feature with no `spec.md` at all (a wayfinder-shaped feature carrying only `map.md`, like `branding`), is treated as `effort` — today's behavior — not an error. `seed-validate-issues.mjs` rejects only an explicit, invalid value.

## `.seed/issues/INDEX.md`

A generated, read-only rollup — one line per feature directory, grouped under four headings, each showing `<done>/<total> done` (or `no tickets yet` for a directory with no `issues/` yet). "Done" here means `Status:` is one of `done`/`wontfix`/`resolved`/`superseded` — anything else counts as outstanding.

Section order, and how a feature lands in each — computed from its tickets' `Status:` plus its `State:` (via `computeBucket` in `.seed/scripts/lib/seed-tracker.mjs`):

1. **`## In progress`** — at least one ticket that's neither `needs-triage` nor terminal, and at least one terminal ticket. Sorted by last activity, most recent first (see below) — this is the section that answers "where is work happening right now."
2. **`## Open`** — at least one non-`needs-triage`, non-terminal ticket, and zero terminal tickets. Alphabetical.
3. **`## Parked`** — nothing currently actionable: no tickets at all, or every non-terminal ticket is `needs-triage`, or (the Area case) every ticket is terminal but `State: area` keeps it out of Done. Alphabetical.
4. **`## Done`** — at least one ticket, `State` is not `area`, and every ticket is terminal. Alphabetical. `done` is reserved for a sealed Effort; an Area with every ticket terminal falls to Parked instead — a quiet-but-perennial component (`seed-ui`, `harness-hardening`) reading as "done" is exactly what invites forking a near-duplicate sibling feature instead of reusing the one that exists.

A `needs-triage` ticket never makes a feature actionable on its own, so a feature whose only outstanding tickets are all `needs-triage` parks rather than staying Open, even alongside completed ones.

Last activity (the `## In progress` sort key) is `git log -1 --format=%ct -- .seed/issues/<feature>/` at index time — directory-scoped, so any commit touching the feature's `spec.md`, `map.md`, or tickets counts, not just a `seed:close` commit. Deliberately git log, not file mtimes: mtimes don't survive a fresh clone or checkout.

Regenerated by `.seed/scripts/seed-index.mjs`, wired into the `PostToolUse` `Write|Edit` hook for paths matching `.seed/issues/*/issues/*.md` (see `.claude/settings.json`) — it refreshes automatically whenever an issue file is edited through Claude Code's `Write`/`Edit` tools. It does **not** catch edits made via `Bash` (e.g. `sed`); run `node .seed/scripts/seed-index.mjs` by hand if you've edited issue files that way and want the index current immediately. Never hand-edit `.seed/issues/INDEX.md` — it's overwritten on the next regeneration.

While `npm run seed:ui` is running, its own watcher (`.seed/ui/server.mjs`) regenerates `INDEX.md` too, on any change anywhere under `.seed/issues/` — a hand-edit in a text editor, `sed`, a `git checkout`, none of it needs Claude Code in the loop. That closes the gap the paragraph above describes, and it's what makes hand-editing a ticket the legitimate **human triage path**: flip the `Status:` line yourself (e.g. `needs-triage` → `wontfix`; valid values are listed under Conventions above), and — with `seed:ui` open — `INDEX.md` catches up on its own within the watcher's debounce window. Worth recording the reason? Add a line under the ticket's own `## Comments` heading while you're there; nothing else to remember. The commit-flavored alternative is `npm run seed:close -- <path> --status wontfix [--note-file <path>]` (see "The start/close ritual" below) — it sets the terminal status, regenerates `INDEX.md`, and commits in one step, same as any other close; reach for it when you want the triage decision committed immediately rather than left for the next `seed:close` to sweep up.

## The start/close ritual

Work on a ticket opens and closes with one command each. Neither is optional-but-nagged: nothing forces `seed:start` to run, and the `Stop` gate only warns when it hasn't (see `docs/agents/quality-gate-hooks.md`).

```bash
npm run seed:start -- .seed/issues/<feature>/issues/NN-<slug>.md
```

Sets `Status: claimed`, regenerates `INDEX.md`, records a session-to-ticket binding in `.seed/.sessions.json` (gitignored, machine-local, including the tree's dirty paths at that moment as a baseline `seed:close` reads back later), and prints the pipeline position — `grill -> tickets -> [implement] -> close`. It refuses a ticket that already carries a terminal `Status:`. It also refuses to bind a claim at all from the repository's **main** worktree — implementation work belongs in a worktree carved out for the batch (`docs/WORKFLOW.md`'s Phase 3) — bypassed only by `SEED_ALLOW_MAIN_WORKTREE=1`, deliberately an environment variable rather than a flag. Running it twice on the same ticket is a no-op plus a re-bind. When agent memory is active, the output ends with a `memory:` block — a digest of prior lessons recorded for the ticket's feature (see `docs/agents/memory.md`).

```bash
npm run seed:close -- .seed/issues/<feature>/issues/NN-<slug>.md [--status <status>] [--message <subject>] [--note-file <path>]
```

In order: checks for a live foreign claim colliding with dirty work in the tree (see below), verifies the acceptance criteria with `seed-check-ticket.mjs` (restoring the ticket untouched and exiting non-zero if a box is still unchecked), sets the terminal `Status:`, regenerates and stages `INDEX.md`, stages the work, and commits — with a `Ticket: <path>` trailer, the only thing tying a commit back to the ticket it closed.

Staging is scoped, not `git add -A`: `seed:start` records the tree's dirty paths as a claim-time baseline, and `seed:close` stages what changed _since_ that baseline, plus its own bookkeeping (the ticket file, `INDEX.md`) — never a path that was already dirty when this ticket was claimed, even one this ticket goes on to edit, since close has no way to tell that edit apart from a peer's. A clean tree at claim time means an empty baseline, so a solo session stages everything, same as before. Anything withheld is printed after the commit, named and reasoned ("dirty before this ticket was claimed"), so an unattributed change is visible rather than silently absorbed (see ticket-closure/05).

Before staging anything, `seed:close` also checks `.seed/.sessions.json` for a live foreign claim (another session's ticket with no `closedAt` — the same detector `docs/agents/quality-gate-hooks.md`'s `Stop` gate uses) and refuses, naming every dirty path outside this ticket's own bookkeeping (the ticket file, `INDEX.md`, the session store, the note file), if one exists. That guard is unchanged by the scoping above and still the only thing that can refuse a close; scoping only narrows what an _unrefused_ close stages.

The baseline only covers dirt that predates this ticket's claim, not a peer who starts writing after it — closing that gap is what `seed:start`'s main-worktree refusal (above) is for instead, by removing the shared tree rather than trying to detect what lands in it.

- `--status` defaults to `done`; it accepts any terminal status (`done`, `resolved`, `wontfix`, `superseded`). `wontfix`/`superseded` are exempt from the acceptance-criteria check, matching the gate above.
- `--message` defaults to the ticket's `Title`.
- `--note-file <path>` is the single flag for a **Closure note** (see `CONTEXT.md`): information that did not exist when the implementation was written — a deliberate deviation, or verification performed afterwards. It writes the file's contents into the ticket's `## Comments` section **and** splits the closure into its own commit, because those are one signal, not two decisions. Without it, everything bundles into one commit, which is what the overwhelming majority of closures should do.

  The note comes from a file rather than the command line because `npm run` forwards arguments through a shell that truncates any value at its first newline — silently, into both the ticket and the commit body. A note worth writing is more than one paragraph, so passing it as text was a trap. The old `--note` flag now fails with that explanation instead of truncating.

Closing refuses a ticket whose `Status:` is already terminal. A closed ticket is a record; something found afterwards is a new ticket that references it, never an amendment (see the findings rule in `CLAUDE.md`). If a close failed partway through its git step and you need to re-run it, set `Status:` back by hand first.

## Does this need a ticket?

Ticket creation is the user's call, not yours. Never run `seed-new-issue.mjs` on your own judgment.

Suggest a ticket when you notice work worth tracking: something substantial, or a decision a future reader would want the reasoning behind. Create it only once the user agrees, or asks for one directly. Default to no ticket until then.

Ask: **would you write acceptance criteria for this, or fix it and move on?** That decides whether to suggest a ticket — not whether to create one.

A small, self-contained change needs neither a ticket nor a suggestion — a UI tweak, a wording fix, a diagram redraw lands as a plain commit, no `Ticket:` trailer.

This governs only whether to open a ticket — not whether or when to commit.

## When a skill says "publish to the issue tracker"

Create a new file under `.seed/issues/<feature-slug>/` (creating the directory if needed) — prefer `.seed/scripts/seed-new-issue.mjs` for issue files.

## When a skill says "fetch the relevant ticket"

Read the file at the referenced path. The user will normally pass the path or the issue number directly.

## Wayfinding operations

Used by `/wayfinder`. The **map** is a file with one **child** file per ticket.

- **Map**: `.seed/issues/<effort>/map.md` — the Notes / Decisions-so-far / Fog body.
- **Child ticket**: `.seed/issues/<effort>/issues/NN-<slug>.md`, numbered from `01`, with the question in the body. A `Type:` line (`research`/`prototype`/`grilling`/`task`) sits in the body just after the frontmatter fence — it's not one of the three required frontmatter fields. A freshly-charted, unclaimed ticket starts at `Status: needs-triage` for HITL types (`grilling`, `prototype`, HITL `task`) or `Status: ready-for-agent` for AFK types (`research`, AFK `task`) — the same distinction the `Type:` line already encodes. `Status:` moves to `claimed` while being worked, `resolved` once answered (all in the standard frontmatter vocabulary — see `triage-labels.md`).
- **Blocking**: the frontmatter `Blocked by:` field lists blocking issue numbers (e.g. `Blocked by: 02, 03`). A ticket is unblocked when every file it lists is `resolved`.
- **Frontier**: scan `.seed/<effort>/issues/` for files that are open, unblocked, and unclaimed; first by number wins.
- **Claim**: set `Status: claimed` and save before any work.
- **Resolve**: append the answer under an `## Answer` heading, set `Status: resolved`, then append a context pointer (gist + link) to the map's Decisions-so-far in `map.md`.
