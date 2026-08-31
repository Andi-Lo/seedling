---
State: area
---

## What to build

Three gaps let the grill → tickets → implement pipeline lose information at its seams: the harness assumes an environment it never establishes, it ships no **Skills** so the ones driving the workflow drift against its own conventions, and it documents its data model and gates but never its rituals — so an agent finishing work re-derives how to commit by reading git history. Close all three: verify the environment before work starts, move the **Skill** set into this repo where it can be versioned and tested with the tooling it drives, and replace the undocumented start/close rituals with two commands. A fourth gap surfaced once `/orchestrate` put a second editor in the same worktree: the gate and the close ritual both assumed a single editor and silently misattributed the other's work.

## Background

Reached via a `/grill-with-docs` session on 2026-08-24, prompted by a transcript in which an agent spent ~10 reasoning steps at the end of an `/implement` session inferring this repo's commit convention from `git log`, at the point its context was most exhausted.

Evidence gathered during that session:

- **The `/implement` close-out step was specified and never shipped.** `.seed/issues/ticket-closure/spec.md` §3 calls for replacing `/implement`'s vague ending with an explicit close-out sequence. Tickets 01–03 shipped the script and hook; §3 needed an edit to a **Skill** living in another repo, so no ticket was ever written for it and the feature closed 3/3 done. The attached transcript is that dropped requirement executing.
- **No Skill referenced `.seed/` at all.** `to-tickets` published to `.scratch/<feature-slug>/issues/`; `code-review` looked for specs under `docs/`, `specs/`, or `.scratch/`, so its Spec axis silently reported "no spec available" on every review run in a seedling repo.
- **Consumers keep building what the harness should own.** `velato/scripts/vendor-skills.mjs` (per-project Skill vendoring, committed to git so cloud/ephemeral sessions work — `sync-skills`' symlinks structurally cannot) and `velato/scripts/setup.mjs` (Node version check, install steps) both exist because seedling ships neither.
- **Nothing verifies that dependencies are installed.** In a checkout where they aren't, `PostToolUse` silently skips formatting for a whole turn (every step is wrapped in `try {} catch {}`), then `Stop` hard-blocks with a raw npm error. None of this repo's worktrees contain a `node_modules` of their own, but they sit inside the main checkout and so inherit its via Node's upward module resolution — which means the gap bites on a fresh clone, a never-installed checkout, or a worktree created outside the repo root, and is invisible in the common nested-worktree case. That invisibility is part of the problem: the failure surfaces only in the setups least likely to be tested.
- **The commit convention was never ambiguous, only unwritten.** 10 of 14 ticket-touching commits bundle the status change with the implementation. All 4 that split it close a ticket carrying information that post-dates the implementation commit — verification results, post-merge confirmation. The same three tickets carrying `## Comments` (3 of 24) are that same population.

Key decisions and the reasoning behind them:

- **Seedling owns Skill content, not just a mechanism for fetching it.** The alternative considered — content stays upstream in `Andi-Lo/agents`, seedling ships only the vendoring mechanism plus a contract test — was rejected because every harness-coupled **Skill** must be edited anyway (`.seed/` paths, the close-out ritual), and upstream's own framing is that Skills are copied in so you can hack on them and make them your own. They are MIT licensed, so redistribution needs only the preserved notice. A contract test can fail a build but cannot fix a third repo; owning the files removes the round-trip. See ADR 0004.
- **Close-out is a script, not prose.** Prose in a `SKILL.md` still makes an agent reason through several decisions on a full context window; a command makes it invoke. Same argument that already justified `seed-check-ticket.mjs`.
- **`## Comments` and the split commit are one signal, so one flag.** Both mean "this closure carries information that post-dates the implementation." Deriving the git behaviour from the reason avoids making an agent reason from git behaviour back to intent.
- **No guide Skill.** Considered and rejected: Skills are _invoked_, `CLAUDE.md` is _loaded_, so knowledge needed before an agent decides anything cannot live behind an invocation — the exact failure mode that left `to-tickets` pointing at `.scratch/` for months. A guide would also be a second prose description of `.seed/` that nothing can verify agrees with `docs/agents/issue-tracker.md`. The real gap it pointed at is that nothing describes the _pipeline_, only the data model; that is four lines in `CLAUDE.md` plus Skills that name the next phase.
- **Tickets stay self-contained; nothing injects the spec.** An earlier proposal had `seed:start` print the sibling `spec.md`. Rejected: 18 of 24 tickets already link their spec, and the tracer-bullet model deliberately sizes a ticket to stand alone. What is missing at cold start is not ticket context but _harness_ context — the rituals — which correctly belongs in `CLAUDE.md` and in commands, not duplicated across 24 tickets.
- **`merge=union` over a custom merge driver.** `INDEX.md` is fully derived, so a conflict in it is never semantically real. A custom driver would produce exactly-correct output but must be registered in local git config, which no checkout carries — reintroducing the silently-absent-until-the-worst-moment failure this spec exists to remove. `union` is built into git, ships in `.gitattributes`, and its wrong intermediate state is cosmetic and self-healing.
- **Considered and not adopted: making `Blocked by` machine-readable.** Would enable a computed frontier and cycle detection, but nothing in this spec needs it, and it is a change to every existing ticket. Left as free text.

## Design

### 1. Environment readiness (ticket 01)

`npm run setup` (promoted from velato's) checks the `.nvmrc` Node version and installs. A `SessionStart` preflight verifies `node_modules` and the Node version and, on failure, tells the agent to run it — before the first edit, while context is cheap. `format-and-index.mjs` keeps swallowing best-effort failures ("prettier can't parse this file") but stops swallowing missing-dependency errors, which are environment faults and must never be silent.

`.gitattributes` gains `.seed/issues/INDEX.md merge=union`, and a `PostToolUse` hook on `Bash` commands matching a merge/pull/rebase regenerates the index, so the garbled intermediate state does not survive to a commit.

### 2. The Skill set (tickets 02, 03)

The manifest gains a directory tier so `skills/` ships as one entry rather than 91 hand-listed paths — a forgotten nested file would ship a **Skill** whose `SKILL.md` links to something absent, which is worse than not shipping it. The existing flat tier gains a coverage test so its omission footgun closes too.

32 Skills move in: the 30 velato vendors, minus `setup-matt-pocock-skills` (obsolete — its job is writing the `docs/agents/` contract files seedling now ships directly), plus `to-questionnaire`, `wizard`, and `teach`, which close `ask-matt`'s three dangling `/skill` references. A closure check over the set found no others.

The harness-coupled Skills are then realigned to `.seed/` and made to defer to `docs/agents/issue-tracker.md` rather than restate a layout inline. A `Stop`-gate contract test makes that permanent: no dead paths, no `Status:` values outside `VALID_STATUSES`, every `/skill` reference resolving to a shipped Skill.

### 3. The ritual (tickets 04, 05)

`seed:start <ticket>` sets `Status: claimed`, records the session-to-ticket binding, and prints pipeline position. `implement`'s first step invokes it — that Skill already receives the ticket path, since it is always called with one. `Stop` **warns** when no binding exists rather than blocking, so a forgotten start degrades to a nudge instead of a wall.

`seed:close <ticket>` verifies the acceptance criteria via the existing `seed-check-ticket.mjs`, flips `Status:`, regenerates and stages `INDEX.md` (derived from the ticket the command just changed, so it is part of the same logical change), stages the work, and bundles it into the implementation commit with a `Ticket:` trailer — closing a traceability gap, since no implementation commit currently names its ticket. `--note` is the single escape hatch for a **Closure note**: it takes the `## Comments` body and splits the commit.

`CLAUDE.md` gains a short section naming the pipeline phases and these two commands.

### 4. Findings during implementation (ticket 07)

The ritual above covers the two ends of a ticket and says nothing about the middle, so a finding that arrives mid-implementation is reasoned about from scratch every time. Five findings across the first two sessions to use the ritual produced five different resolutions, two of which shipped work no ticket describes.

The sorting test is counterfactual, not size-based: **would this problem still exist if this ticket had never been written?** If no, it is a shortcoming of what the ticket is delivering and is fixed inside it — that is ordinary code review, and routing it elsewhere is the ceremony that makes a process get abandoned. If yes, it is pre-existing and needs its own ticket, after which fixing it now on the same branch (closed with its own trailer) and leaving it on the frontier are equally correct.

Recording first is what makes the second choice safe, and it is the half that has actually been failing. The trivial case keeps an escape valve calibrated against a judgement developers already make: if it is not worth a line in the PR description, it needs no ticket.

The framing matters as much as the rule. A ticket here is a **receipt, not a cycle** — two commands on the branch you are already on, never grill → spec → review → separate PR. The objection this design first drew was to the ceremony it appeared to demand, not to the recording, so the wording says so explicitly.

Considered and rejected: a dedicated `seed:finding` command wrapping the two existing ones. It would save a command and stamp the originating ticket automatically, but `seed-new-issue.mjs` plus `seed-close` already do the work, and the load-bearing part is the rule, not more machinery. Revisit if the two-command form proves heavy in practice.

Two mechanical holes are closed alongside it, both defects in §3's work found after ticket 04 closed: `seed-close` re-closing an already-terminal ticket (how a mislabelled note reached a `done` ticket), and `--note` taking its text as a command-line argument, which `npm run` silently truncates at the first newline — losing every paragraph but the first of the only kind of note worth writing.
