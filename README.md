# Seedling

A personal AI Harness for starting projects with a working set of conventions already wired in: a vendored agent Skill set, enforced formatting/linting on every edit, a lightweight local issue tracker, and a
place for domain documentation to live.

- Workflow and Skills
- Local Issue tracker with UI
- Agent Memory
- Guardrails and prebuild hooks
- Smarter tooling that save tokens

## How the workflow runs

Work is tracked as markdown files in `.seed/`, committed with the code. An idea is **grilled** into a spec, the spec is cut into **Issues**, and the Issue files land on master, so open work is visible before any branch exists. You then branch into a **git worktree**, and `/seed implement` works the Issues as one **Batch** in one session: one start gate, then each Issue in dependency order — `seed.mjs start` claims it, the session builds it, `seed.mjs close` runs the gate and writes the commit with a `Ticket:` trailer, the only link between a commit and its reason. One review covers the whole Batch before the branch goes up as a PR.

```mermaid
flowchart LR
    A["<b>grill</b><br/>/seed grill<br/>then /seed spec<br/><i>idea → spec.md</i>"]
    B["<b>tickets</b><br/>/seed tickets<br/><i>spec → NN-slug.md, on master</i>"]
    C["<b>implement</b><br/>/seed implement<br/><i>one Issue → working code</i>"]
    D["<b>close</b><br/>seed.mjs close<br/><i>gate → commit + trailer</i>"]
    E["<b>PR</b><br/><i>one review per Batch,<br/>then merge</i>"]
    A --> B --> C --> D --> E
    D -.->|"next Issue,<br/>same session"| C
```

- **grill** — `/seed grill` interviews you about the idea against `CONTEXT.md` and the ADRs, then `/seed spec` writes the spec. Not sure of the domain yet? `/seed explore` drafts a spec for you to react to; `/seed spike` builds the idea unattended so you can judge the result instead.
- **tickets** — `/seed tickets` cuts the spec into tracer-bullet Issues, each declaring what blocks it.
- **implement** — in a worktree, `/seed implement <spec>` shows one start gate, then claims, builds and closes each Issue in dependency order.
- **close** — `seed.mjs close` checks every acceptance criterion and the Built section, runs the gate, and commits. After the last Issue, `/seed review` reviews the Batch's diff on four axes and `/seed fix` fixes each blocking finding.

Grill, spec and tickets are conversations: the agent asks, you decide. Keep them in one window. Implement and close are the agent working, you reviewing.

| You want to…                                        | Reach for                                               |
| --------------------------------------------------- | ------------------------------------------------------- |
| Sharpen a vague idea                                | `/seed grill`                                           |
| Draft a first-cut spec before you know the domain   | `/seed explore`                                         |
| Build an idea unattended and judge the result       | `/seed spike <idea>`                                    |
| Answer a design question that needs runnable code   | `/seed prototype`, bridged by `/seed handoff`           |
| Turn a settled conversation into a spec             | `/seed spec`                                            |
| Turn a spec into Issues                             | `/seed tickets`                                         |
| See everything outstanding                          | `.seed/.local/INDEX.md`, or `seed.mjs ui`               |
| Work a spec's Issues as one Batch                   | `/seed implement <spec-path>`, in a worktree off master |
| Work just some Issues, or one                       | `/seed implement #N #M`, or Issue paths                 |
| Record something you found but aren't fixing now    | a `seed.mjs new-issue` receipt, then move on            |
| Fix something that doesn't work as intended         | `/seed fix "<bug description>"`, pre- or post-close     |
| Review a branch or PR                               | `/seed review <fixed point>`                            |
| Keep a lesson the next session shouldn't re-pay for | `/seed remember`, once memory is active                 |
| Abandon an Issue                                    | `seed.mjs close <path> --status wontfix`                |
| Handle incoming bugs and requests you didn't write  | `/seed triage`                                          |
| Find the right command for anything else            | `/seed help <question>`                                 |

The Batch's start/close details live in [the tracker doc](.claude/skills/seed/docs/issue-tracker.md), the findings rule in [`/seed fix`](.claude/skills/seed/reference/fix.md#the-findings-fork), and context handling in [the router](.claude/skills/seed/SKILL.md#context-handling).

## Getting started

### Prerequisites

- Node.js 22+ (required by the tracker UI's live-reload, which relies on recursive `fs.watch` — reliable on Linux only from Node 22 onward)
- [Claude Code](https://claude.com/claude-code)

Use GitHub's **Use this template** button — it clones from seedling's `template` branch, which carries only the generic tooling (no seedling's own tickets, glossary, or README):

```bash
git clone https://github.com/Andi-Lo/seedling.git my-project
cd my-project
npm run setup
```

## Adding seedling to an existing project

Add seedling as a git-URL dependency pinned to a release tag, then run the apply script:

```bash
npm install --save-dev "seedling@github:Andi-Lo/seedling#<vX.X.X>"
npx seedling apply
```

`npm install` just clones seedling's source tree into `node_modules/seedling` — no lifecycle script runs, so there's nothing for an install-script allowlist to gate. `npx seedling apply` builds a `dist/` containing only the generic tooling tier on the spot, from that source tree, into a scratch temp dir, then copies its files into your repo: creating anything missing, and merging seedling's `scripts`/`devDependencies` into your `package.json` without touching anything else in it (your own `name`, `dependencies`, and any scripts/deps seedling doesn't own are left alone). `npx seedling diff <path>` shows what changed for a single shipped file — your copy against what seedling currently ships — without writing anything.

### Updating later

If your project predates the base store, run `npx seedling backfill-base <path...>` (or `--matching`) against the currently installed version, before running `npm install` for the new tag below — it records a base for marker-less legacy files so the next apply can merge them instead of leaving them stuck.

The version marker lives at `.seedling/version`. A project whose marker still sits at the pre-migration root `.seedling-version` needs no action — the next apply moves it automatically.

Bump the pinned tag in your `package.json` and re-run:

```bash
npm install
npx seedling apply
```

Every file in the report gets exactly one line, starting with one of a fixed set of outcomes:

- `created` / `updated` — a new file, or a harness-owned one that matched what you already had. Nothing to review.
- `overwrote` — a harness-owned file you'd edited locally. The incoming version won; move your change upstream instead of re-applying it here.
- `merged` — a shared file (`.gitignore`, the hook wiring) where your edit and seedling's touched different lines. A normal three-way merge — review with `git diff`.
- `conflict` — a shared file where your edit and seedling's touched the same lines, or a legacy file with no recorded base. The merge markers land in a gitignored side directory instead of your tree, ready for your editor's merge view.
- `collision` — a file already in your tree that seedling has never recorded, so it can't tell whether it's yours or seedling's own. Left untouched.
- `kept` — a config file you own (lint config, `.nvmrc`, `.env.example`, `CONTEXT.md`, and the like). Seedling creates it once and never touches it again; shown only under `--dry-run` or `--interactive`.
- `default-changed` — a `kept` file whose shipped default has moved since you got it. `npx seedling diff <path>` shows the change so you can pull it in by hand.
- `repaired` — already current; just a stale version marker resynced.
- `merged package.json` — the dedicated `scripts`/`devDependencies` key-merge.
- `removed` — a harness-owned file seedling no longer ships, and you never edited it. Deleted.
  Nothing to review.
- `orphaned` — the same, but you had edited it. Left in place; the line names where the edit
  belongs (the mirrored Project doc, or the config-class seam). `npx seedling apply --force <path>`
  deletes it once you've moved the edit.

`npx seedling diff <path>` shows what changed for a single shipped file — your copy against what seedling currently ships — without writing anything.

A `conflict`, `collision`, or `kept` file stays that way until you say what to do with it: `npx seedling apply --force <path>` takes the incoming version of one named file, `--force` alone takes it for every remaining one, and `--interactive` stops at each and offers overwrite / keep / diff. For a `conflict` it also offers resolved: merge what you want from `.seedling/conflicts/<path>` into your file, run `--interactive`, and answer `r`. Your file stays as it is, and the next release merges against the version you just merged, so the same conflict doesn't come back. `keep` leaves the conflict open, and the next apply asks again.

If your `CLAUDE.md` predates the move to `.claude/rules/seedling.md`, `apply` hints at it every run; `npx seedling migrate claude-md` removes seedling's old sections and leaves the rest of the file byte-for-byte, so the cleanup is a reviewable `git diff` rather than hand surgery.

## Structure

Once installed it gives you this structure

```
.
├── .claude/settings.json   # hooks: format/lint on edit, lint+test gate on Stop
├── .claude/rules/seedling.md  # seedling's own instructions, loaded at launch alongside CLAUDE.md
├── CLAUDE.md               # a stub inviting your own instructions; seedling never rewrites it
├── CONTEXT.md              # domain glossary (empty, ready for your domain wording)
├── .seed/                  # The Issue Tracker
│   ├── issues/             # the growing ground for tickets :)
│   ├── INDEX.md            # an auto generated overview of your tickets
├── docs/
│   ├── adr/                # architecture decision records
│   ├── adr/                # architecture decision records
│   └── explainers/         # explainer documents generated by /explain
├── scripts/                # build/apply/release tooling, tracker, plus tests
└── skills/                 # the vendored agent Skill set, shipped as one tree
```

## Releasing

Every change consumers should receive needs a tagged release — there's no continuous propagation.

```bash
# <major | minor | patch>
npm run release -- <patch> "<what changed>"
git push origin <the tag it printed>
```

`npm run release` takes `major`, `minor`, or `patch` and a required message. Review the tag, then push it.

If the change should also reach fresh `git clone`s via GitHub's **Use this template** button, rebuild the `template` branch from the same tag and push it:

```bash
npm run release:template-branch
git push origin template
```

## Available scripts

These are seedling's own maintainer-facing scripts — for the consumer-facing after `npx seedling apply` and can be found in `package.json`

| Script                            | Description                                         |
| --------------------------------- | --------------------------------------------------- |
| `npm run setup`                   | Verifies the Node version and installs dependencies |
| `npm run reap`                    | Removes local branches/worktrees merged to default  |
| `npm run sync-default-branch`     | Brings a worktree's branch up to date with default  |
| `npm run format`                  | Formats the repo with Prettier                      |
| `npm run format:check`            | Checks formatting without writing                   |
| `npm run lint`                    | Lints with ESLint                                   |
| `npm run test:scripts`            | Runs the test suite for `scripts/`                  |
| `npm run seed:new-issue`          | Scaffolds a new issue file under `.seed/`           |
| `npm run seed:draft`              | Captures a zero-decision Draft under `.seed/`       |
| `npm run seed:validate`           | Validates issue frontmatter across `.seed/`         |
| `npm run seed:index`              | Regenerates `.seed/INDEX.md`                        |
| `npm run seed:start`              | Claims a ticket and binds it to this session        |
| `npm run seed:close`              | Verifies, closes, and commits a ticket              |
| `npm run seed:check-structure`    | Warns about crowded or new folders on this branch   |
| `npm run seed:memory-state`       | Toggles the agent-memory feature's activation state |
| `npm run seed:validate-memory`    | Validates the agent-memory log's schema and secrets |
| `npm run seed:remember`           | Appends one entry to the agent-memory log           |
| `npm run seed:ui`                 | Serves the local tracker viewer                     |
| `npm run build`                   | Builds `dist/` from the manifest                    |
| `npm run release`                 | Tags the next major/minor/patch release             |
| `npm run release:template-branch` | Rebuilds the `template` branch from a fresh `dist/` |

## Documentation

- [How the workflow runs](#how-the-workflow-runs) — the tutorial above: the four phases and which command to reach for. Start here.
- [.claude/skills/seed/SKILL.md](.claude/skills/seed/SKILL.md) — the `/seed` router, its command table, and the shared tracker conventions
- [ARCHITECTURE.md](ARCHITECTURE.md) — the v5 layout and the structural conventions a Batch review checks placement against
- [.claude/rules/seedling.md](.claude/rules/seedling.md) — seedling's own instructions, loaded at launch alongside `CLAUDE.md`
- [.claude/skills/seed/docs/](.claude/skills/seed/docs/) — how the issue tracker, domain docs, and quality gates are meant to be used
- [docs/explainers/](docs/explainers/) — human-facing explainer snapshots of shipped features, produced by `/explain`; the reference docs above stay authoritative
- [docs/adr/](docs/adr/) — architecture decision records, added as decisions get made
- [ADR 0001](docs/adr/0001-distribution-via-git-url-dependency.md) — why seedling ships as a git-URL dependency with a curated `dist/` and a manual apply script, instead of an npm registry package or a git submodule/subtree
- [ADR 0004](docs/adr/0004-seedling-owns-skill-content.md) — why seedling vendors the Skill set itself rather than shipping just a mechanism for fetching it
