# The workflow

How work moves through this repo, from a vague idea to a merged commit — and, at each step, which command to reach for.

This is the tutorial. It assumes you know nothing about the repo beyond `npm install` having worked. Read it top to bottom once; after that you'll only come back for the [decision table](#when-to-reach-for-what) at the end.

Two things it is not: it is not a reference for the tracker's file format (that's [docs/agents/issue-tracker.md](agents/issue-tracker.md)), and it is not a list of rules for the agent (that's [CLAUDE.md](../CLAUDE.md)). This is the shape of the process a human needs in their head.

## The one-paragraph version

Work is tracked as markdown files in `.seed/`, committed alongside the code. A unit of work is a **ticket** — one file. You open a ticket with `npm run seed:start`, do the work, and close it with `npm run seed:close`, which writes the commit for you and stamps it with a `Ticket:` trailer pointing back at the file. That trailer is the only thing connecting a commit to the reason it exists, which is why closing by hand is a bad habit. Everything else below is either how tickets get created in the first place, or what to do when something unexpected turns up in the middle.

## The four phases

```mermaid
flowchart LR
    A["<b>grill</b><br/>vague idea<br/>↓<br/>hard questions"]
    B["<b>tickets</b><br/>spec.md<br/>↓<br/>NN-slug.md files"]
    C["<b>implement</b><br/>one ticket<br/>↓<br/>working code"]
    D["<b>close</b><br/>verify + commit<br/>↓<br/>Ticket: trailer"]
    A --> B --> C --> D
    C -.->|next ticket| C
```

_The pipeline. `npm run seed:start` prints your position in it every time you claim a ticket._

The phases are sequential per **feature**, not per repo — you can be implementing feature A while feature B is still being grilled. Most days you live entirely in `implement → close`, looping, because the first two phases already ran.

### Phase 1 — grill

You have an idea and it is fuzzier than you think. This phase exists to find that out cheaply, before it becomes code.

There's no command. It's a conversation, and the output is a `.seed/issues/<feature-slug>/spec.md`: what's being built, what's deliberately excluded, and — the part that pays for itself later — what was considered and rejected, with the reason. Six months on, the rejected alternatives are the only part you can't reconstruct from the code.

A feature is just a directory. Creating one is creating the directory.

### Phase 2 — tickets

The spec becomes a numbered series of ticket files:

```bash
npm run seed:new-issue -- <feature-slug> "Add the thing that does the thing"
```

That scaffolds `.seed/issues/<feature-slug>/issues/NN-<slug>.md` with the frontmatter already correct and the number already taken. Prefer it over writing the file by hand — a malformed header fails the next lint gate, and the numbering is per-feature, so guessing gets you a collision.

Each ticket carries three fields and two sections:

| Field / section          | What it's for                                                          |
| ------------------------ | ---------------------------------------------------------------------- |
| `Title:`                 | The human name. The filename carries the number; the title doesn't.    |
| `Status:`                | Where it is. `ready-for-agent` → `claimed` → `done` is the happy path. |
| `Blocked by:`            | Free text naming what has to land first. `none` when nothing does.     |
| `## What to build`       | Prose. The problem and its shape, not an implementation plan.          |
| `## Acceptance criteria` | Checkboxes. **These are load-bearing** — see below.                    |

The acceptance criteria are not decoration. `seed:close` refuses to close a ticket with an unchecked box, so they are the contract that decides when you're allowed to stop. Write them as things you could observe, not intentions: "`npm run test:scripts` passes in a checkout where `data.json` exists" is checkable; "the code is clean" is not.

A ticket should be one sitting's work. If you can't write acceptance criteria for it, it's two tickets.

### Phase 3 — implement

```bash
npm run seed:start -- .seed/issues/<feature>/issues/NN-<slug>.md
```

This sets `Status: claimed`, regenerates the tracker index, records which session is working which ticket, and prints where you are in the pipeline. It refuses a ticket that's already finished.

Then you write the code. Two gates run whether you ask for them or not, if you're working inside Claude Code: every file you write gets formatted and lint-fixed, and you can't finish a turn while lint or the test suite is red. Working outside Claude Code, run them yourself:

```bash
npm run format && npm run lint && npm run test:scripts
```

Branch per ticket is the norm — `claude/<short-slug>` — but nothing enforces it, and a small ticket landing straight on a feature branch that's already open is fine. What is not fine is a commit with no ticket behind it.

### Phase 4 — close

```bash
npm run seed:close -- .seed/issues/<feature>/issues/NN-<slug>.md -m "What changed"
```

One command does five things in order: verifies every acceptance-criteria box is checked (and stops, leaving the ticket untouched, if one isn't), sets the terminal status, regenerates and stages the index, stages your work, and commits with a `Ticket: <path>` trailer.

```mermaid
flowchart TD
    S["seed:close"] --> V{"all boxes<br/>checked?"}
    V -->|no| X["stop — ticket untouched,<br/>exit non-zero"]
    V -->|yes| T["set Status: done"]
    T --> I["regenerate + stage INDEX.md"]
    I --> W["stage the work"]
    W --> N{"--note-file<br/>given?"}
    N -->|no| C1["one commit<br/>+ Ticket: trailer"]
    N -->|yes| C2["two commits:<br/>work, then closure"]
```

_What `seed:close` does. The note branch on the right is rare — see below._

Useful flags:

- `--status` defaults to `done`. It also takes `wontfix` and `superseded`, which skip the acceptance-criteria check, because a ticket you're abandoning was never going to satisfy them.
- `--message` defaults to the ticket's title, which is usually right.
- `--note-file <path>` is for a **closure note**: something that did not exist when you wrote the implementation — a deliberate deviation from what the ticket asked for, or verification you performed afterwards. It writes the file into the ticket's `## Comments` **and** splits the closure into its own commit, because those are one signal rather than two decisions. Roughly one closure in eight needs it.

  It takes a file rather than a string on purpose. `npm run` truncates any argument at its first newline, silently, and a note worth writing is more than one paragraph — so the string form was a trap and now fails with an explanation instead.

**Closing is one-way.** `seed:close` refuses a ticket that's already terminal. A closed ticket is a record of what happened, not a document you keep editing; anything you learn afterwards is a new ticket that references it. There is no reopen, and that's deliberate.

## When something turns up mid-ticket

This is the part that used to get re-argued every session, so it's worth reading even if you skimmed the rest.

You're implementing ticket 04 and you notice something wrong — a bug in code you didn't touch, a stale comment, a test that only passes by luck. You now have six questions competing at once: is it in scope, fix it or defer, which commit, which branch, which PR, recorded where.

There is one question, and the rest follow from it:

> **Would this problem still exist if this ticket had never been written?**

```mermaid
flowchart TD
    F["something turns up"] --> Q{"would it exist if this<br/>ticket had never been written?"}
    Q -->|"No — I caused it"| A["fix it in this ticket<br/><i>open nothing</i>"]
    Q -->|"Yes — it predates me"| T{"worth a line in the<br/>PR description?"}
    T -->|no| Z["just fix it<br/><i>no ticket</i>"]
    T -->|yes| N["seed:new-issue"]
    N --> P{"fix it now?"}
    P -->|yes| C["fix on this branch,<br/>seed:close it<br/><i>own commit, own trailer</i>"]
    P -->|no| L["leave it ready-for-agent<br/><i>move on</i>"]
```

_The findings fork. The test is counterfactual, not size-based — a two-line fix and a two-day fix sort the same way._

**No — it wouldn't exist without this ticket.** Then it's a shortcoming of what you're delivering. Fix it right here. This is ordinary code review; a reviewer who finds a gap in your work expects you to close it in your branch, not to file paperwork. Open nothing.

**Yes — it was already broken.** Then it's pre-existing work that happens to have been discovered by you. Give it its own ticket. Then choose freely: fix it now on the branch you're already on and close it with its own commit and its own trailer, or leave it `ready-for-agent` and carry on with what you were doing. Both are correct.

The half that actually fails in practice is the recording, not the fixing — which is why the ticket comes first and the fix-or-defer choice comes second.

**A ticket here is a receipt, not a cycle.** This is the point people get wrong and then abandon the process over. It is two commands on the branch you're already on:

```bash
npm run seed:new-issue -- <feature> "Fix the arg mismatch" --status claimed
# ...fix it...
npm run seed:close -- .seed/issues/<feature>/issues/NN-fix-the-arg-mismatch.md -m "Fix the arg mismatch"
```

Same branch, same PR, no separate review round, no fresh grill → spec → tickets loop. If that's what you thought was being demanded, it isn't.

**The escape valve.** Not everything deserves a file. The calibration is a judgement you already make: _if it isn't worth a line in the PR description, it doesn't need a ticket._ A typo in a comment is not a finding.

**Never append to the ticket you're on.** A finding is not an amendment to the thing that found it. And never to a closed one — that one's not a convention, it's enforced; `seed:close` will refuse.

## When to reach for what

| You want to…                                     | Command                                         |
| ------------------------------------------------ | ----------------------------------------------- |
| See everything outstanding                       | `.seed/issues/INDEX.md`, or `npm run seed:ui`   |
| Turn a spec into tickets                         | `npm run seed:new-issue -- <feature> "<title>"` |
| Start work on a ticket                           | `npm run seed:start -- <path>`                  |
| Finish work on a ticket                          | `npm run seed:close -- <path> -m "<subject>"`   |
| Record something you found but aren't fixing now | `npm run seed:new-issue` — then move on         |
| Abandon a ticket                                 | `npm run seed:close -- <path> --status wontfix` |
| Check your formatting and lint before committing | `npm run format && npm run lint`                |
| Fix a broken tracker file                        | `npm run seed:validate`                         |

Two things deliberately have no command. **Reopening a closed ticket** — file a new one that references it. **Editing `INDEX.md`** — it's generated; `npm run seed:index` rebuilds it.

## Why it's shaped this way

Short version of the trade-offs, so you don't re-litigate them:

- **Files, not GitHub Issues.** The tracker travels with the repo, works offline, diffs in review, and needs no auth. Cost: no cross-repo view, and no notifications. See [docs/agents/issue-tracker.md](agents/issue-tracker.md).
- **A trailer, not a branch name.** Branch names get deleted after merge; the `Ticket:` trailer survives in history forever, which makes `git log` answer "why does this code exist".
- **Close is one-way.** A reopenable ticket becomes a thread, and threads grow until nobody reads them. Records stay small because they're immutable.
- **The counterfactual test, not a size test.** "Is it small enough to just fix?" invites a fresh argument every time and produced five different answers to five similar findings. "Did this ticket cause it?" has one answer, and it's the same answer tomorrow.
- **No `seed:finding` command.** It was considered — it would save a command and stamp the originating ticket automatically. Rejected because the two existing commands already do the work and the load-bearing part is the rule, not more machinery. Worth revisiting if the two-command form proves heavy.
