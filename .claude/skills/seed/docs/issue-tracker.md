# Issue tracker: Local Markdown

Issues and specs are markdown files under `.seed/issues/`, committed with the code. `.seed/` holds data only. The tooling is the Seed bundle, `.claude/skills/seed/`; every command runs as `seed.mjs <command>` from the repository root.

## Conventions

- One feature per directory: `.seed/issues/<feature-slug>/`, with its spec at `spec.md`.
- Each ticket is its own file at `.seed/issues/<feature-slug>/issues/<NN>-<slug>.md`, numbered from `01`; never one combined tickets file. The number is identity (filename, `Ticket:` trailer, `seed.mjs start #N`): never renumber or sub-number (`01a`). Order comes only from `Blocked by:`. A late prerequisite takes the next number plus `--blocks`.
- Every issue file opens with this frontmatter, fields in this order:

  ```
  ---
  Title: <human title, no number prefix>
  Status: <needs-triage|needs-info|ready-for-agent|ready-for-human|wontfix|done|resolved|superseded|claimed — see triage-labels.md>
  Blocked by: <none, or free text naming the blocking ticket(s)>
  ---
  ```

  The lines parse as `Key: value`, split on the first `:`, not as YAML. `Title` and `Blocked by` must not contain `": "`, which breaks GitHub's front-matter preview; bare colons and backticks elsewhere are fine. `seed.mjs new-issue` enforces this, and `seed.mjs validate` under `--strict`. The body has no `# H1`.

- `seed.mjs validate` checks every issue's frontmatter (presence, order, valid `Status:`) and each feature's `Blocked by:` edges (a `#NN`/`NN` reference to a missing ticket, or a cycle) in the `Stop` gate.
- `seed.mjs check-ticket <path>` warns when `Status:` is `done`/`resolved` but an `## Acceptance criteria` box is unchecked. The `PostToolUse` hook blocks the edit that introduces the mismatch ([quality-gate-hooks.md](quality-gate-hooks.md)).
- `seed.mjs new-issue <feature-slug> <title> [--status <status>] [--blocked-by <text>] [--blocks <NN,NN>] [--type <research|prototype|grilling|task>]` scaffolds an auto-numbered issue; prefer it to hand-writing one. Without `--type` the body is `## What to build` / `## Acceptance criteria`; with it, a `Type:` line and `## Question`, and `Status:` defaults by type ([triage-labels.md](triage-labels.md)). Write the body afterward with `Write`/`Edit`, never through argv or a heredoc. It errors when the feature directory does not exist.
- `--blocks <NN,NN>` adds the new issue to `Blocked by:` on each listed issue. If any listed issue is missing or terminal, `new-issue` refuses and writes nothing, not even the new issue.
- `seed.mjs draft "<title>"` captures a **Draft** (`CONTEXT.md`) at `.seed/issues/drafts/issues/NN-<slug>.md`: frontmatter only, `Status: needs-triage`, creating `drafts/` on first use. `drafts/` has no `spec.md`. A Draft is never claimed, closed, or named in a `Ticket:` trailer, and carries no link back from `/seed explore` or `/seed grill`. Delete one with `rm`/`git rm`.
- A `## Blocked by` body section, when present, is free-text rationale for the frontmatter value; no tool parses it.
- Comments append under a `## Comments` heading at the bottom.
- Citing earlier records, `.seed/.local/INDEX.md`, and the founding record's `State:`/`Effort`/`Area` fields: [tracker-internals.md](tracker-internals.md).

## The start/close ritual

While a claimed ticket stays open, the `Stop` hook reminds the session to close it.

```bash
seed.mjs start .seed/issues/<feature>/issues/NN-<slug>.md
```

Sets `Status: claimed`, regenerates `INDEX.md`, binds the session to the ticket in `.seed/.local/sessions.json` (gitignored), records the tree's dirty paths as the claim-time baseline, and prints the pipeline position. Refuses:

- a ticket with a terminal `Status:`;
- any claim from the repository's main worktree, unless `SEED_ALLOW_MAIN_WORKTREE=1` is set; work in the Batch's worktree;
- a second ticket while the session's bound ticket is open. A session holds one claim at a time; close the open one first.

Running `start` again on the session's own ticket is a no-op plus a re-bind.

With agent memory on, it prints one `memory:` line with the lesson count and `seed.mjs lesson`; lessons arrive through the Lesson catalog ([memory.md](memory.md)).

```bash
seed.mjs close .seed/issues/<feature>/issues/NN-<slug>.md [--status <status>] [--message <subject>] [--note-file <path>]
```

Verifies the acceptance criteria with `seed.mjs check-ticket` and refuses on an unchecked box, then sets the terminal `Status:`, regenerates `INDEX.md`, stages what changed since the claim, and commits with a `Ticket: <path>` trailer. [tracker-internals.md](tracker-internals.md) covers staging, foreign claims, and recovery from a failed git step.

- `--status` defaults to `done` and accepts any terminal status; `wontfix`/`superseded` skip the acceptance-criteria check.
- `done` also requires a non-empty `## Built` section (below); `resolved`, `wontfix`, and `superseded` close without one.
- A failing quality gate refuses the close and restores `Status:`.
- After committing, it prints `seed.mjs check-structure` warnings and notes without refusing; limits live under `structure` in `.seed/config.json`. The Batch review blocks on a warning: a folder this branch took past its limit. A note, a folder already past it at the merge-base, never blocks.
- `--message` defaults to the ticket's `Title`.
- `--note-file <path>` adds a **Closure note** (`CONTEXT.md`), information that did not exist when the implementation was written, such as a deliberate deviation or after-the-fact verification, to `## Comments` and commits the closure separately. Pass a file, never inline text. Without it, everything lands in one commit, as most closures should.

**Closing is one-way.** `seed.mjs close` refuses a terminal ticket, and nothing reopens one. Anything learned later is a new ticket referencing it.

When the work cost more than planned (a failed step needing a manual workaround, a wrong first attempt, a blocking review finding, a stop or halt), `/seed implement` writes a `## Trackbacks` section after `## Built` before closing. Each Trackback is a fact, not a verdict. Once per Batch, after the review, the Lesson sweep judges every Trackback and routes each lesson ([memory.md](memory.md)). Outside a Batch, `/seed fix` asks the lesson question after a verified fix and at a guardrail stop.

## The Built section

A ticket closing `done` carries a `## Built` section after `## Acceptance criteria`, written before `seed.mjs close`. It lists:

- each file the ticket created, with the convention its placement follows;
- the entry points and seams it added;
- any ticket the Batch split off or added while working this one, by number;
- any placement decision, with its reason;
- `Lesson <id8> applied: <the evidence its Check names>` for each lesson that changed the work, and `Lesson <id8> wrong: <why>` for each Shown lesson whose content was false for it, by the catalog's short id. A Shown lesson that did not fit the work needs no line. `seed.mjs close` lists the lessons shown for the ticket that carry neither line, and commits anyway.

The Built section stays as it was at close. A later fix, typically through `/seed fix` from the Batch review, commits with the ticket's `Ticket:` trailer and states its change in Built terms in the commit body. A ticket's ledger entry is its Built section plus the later commits carrying its `Ticket:` trailer (`git log --grep='Ticket: <ticket path>'`). A Batch's ledger is its tickets' entries in close order.

## Does this need a ticket?

Ticket creation is the user's call. Never run `seed.mjs new-issue` on your own judgment, with one exception.

**In-scope re-planning during a Batch.** Work that would not exist without the spec the Batch delivers is in scope. A running Batch may split one of its tickets or add a prerequisite without asking: `seed.mjs new-issue` takes the next free number, `--blocks` points it at the tickets it precedes, and a split narrows the original's acceptance criteria. Record each in the discovering ticket's `## Built` section and report it at the end of the Batch. Anything else follows the rest of this section.

Suggest a ticket for work you would write acceptance criteria for, or a decision a future reader needs the reasoning behind. Create it only once the user agrees or asks. A small, self-contained change (a UI tweak, a wording fix) gets neither ticket nor suggestion and lands as a plain commit without a `Ticket:` trailer. This rule governs tickets only, not commits.

## Skill phrases

- "Publish to the issue tracker": create `.seed/issues/<feature-slug>/` if it does not exist, then the file with `seed.mjs new-issue`.
- "Fetch the relevant ticket": read the file at the path or issue number the user gives.

## Settled decisions

Do not re-propose these:

- Files, not GitHub Issues.
- Tickets live on master; work happens on branches landing through a PR. A finding's ticket is born on the branch where the finding was.
- The `Ticket:` trailer, not a branch name, ties code to its ticket.
- One session for grill → tickets, one per Batch ([phase-boundary tree](../reference/help-phase-boundary-tree.md)).
- Findings use the counterfactual test, not a size test.
- No `seed.mjs finding` command: `/seed fix` is a procedure around `new-issue` and `close`.
