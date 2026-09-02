# Seedling

A personal template for starting new [Claude Code](https://claude.com/claude-code) projects with a working set of conventions already wired in: a vendored agent Skill set, enforced formatting/linting on every edit, a lightweight local issue tracker, and a place for domain documentation to live.

There are two ways to get it, depending on whether you're starting a project or already have one. Both start from the exact same curated set of files — see [ADR 0001](docs/adr/0001-distribution-via-git-url-dependency.md) for why.

## Starting a fresh project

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

`npm install` just clones seedling's source tree into `node_modules/seedling` — no lifecycle script runs, so there's nothing for an install-script allowlist to gate. `npx seedling apply` builds a `dist/` containing only the generic tooling tier on the spot, from that source tree, into a scratch temp dir, then copies its files into your repo: creating anything missing, and merging seedling's `scripts`/`devDependencies` into your `package.json` without touching anything else in it (your own `name`, `dependencies`, and any scripts/deps seedling doesn't own are left alone).

### Updating later

Bump the pinned tag in your `package.json` and re-run:

```bash
npm install --save-dev "seedling@github:Andi-Lo/seedling#<newer-tag>"
npx seedling apply
```

`apply` never silently overwrites a file you've customized. On every run it checks each seedling-owned file against a checksum recorded the last time `apply` touched it (in `.seedling-version`, written to your repo root): unchanged since last apply → updated to the new version; edited locally → three-way merged against the version you last received, when the change and the upstream update touch different lines, or left alone and printed in a `skipped` report for you to review by hand when they overlap. `apply` also keeps a copy of every file it writes in `.seedling/base/` (committed alongside `.seedling-version`, since a clone or worktree without it can't three-way merge) — that's what a future `apply` diffs your edit and the upstream change against.

A `merged` file is written straight into your tree — review it with `git diff` before committing, since a textually clean merge can still be semantically wrong. Merging never touches a file whose divergence predates this feature (no stored base exists yet) or that conflicts outright; both keep landing in `skipped`. To bring a `skipped` file back under automatic updates, don't hand-port the upstream change — a hand-written copy hashes differently from the shipped file, so every future `apply` keeps skipping it. Copy the file verbatim out of `node_modules/seedling` instead; the next `apply` recognizes it as already current, reports it as `repaired`, and resyncs its `.seedling-version` entry.

### Contributing a fix back

If applying to a real project surfaces a gap in the generic tooling itself (not something specific to that project), fix it here rather than patching the consumer's copy — the file is meant to be updatable, and a local patch just becomes silent drift the next `apply` will skip. Land the fix, cut a new release (below), and re-apply in the consumer.

## Releasing

Every change consumers should receive needs a tagged release — there's no continuous propagation.

```bash
npm run release -- patch "<what changed>"
git push origin <the tag it printed>
```

`npm run release` takes `major`, `minor`, or `patch` and a required message, computes the next version from the highest existing `vX.Y.Z` tag, and creates a local annotated tag with that message (`vX.Y.Z: <what changed>`). It refuses to run from anything but `master`, or with a dirty working tree. It never pushes — review the tag, then push it yourself:

```bash
git push origin v1.2.0
```

If the change should also reach fresh `git clone`s via GitHub's **Use this template** button, rebuild the `template` branch from the same tag and push it:

```bash
npm run release:template-branch
git push origin template
```

`release:template-branch` never pushes on its own — it only rebuilds the local branch — so a consumer-only fix (no fresh-scaffold impact) can skip this step.

## Features

- **Skill set** — 33 agent Skills (`implement`, `tdd`, `grill-with-docs`, `code-review`, and the rest) vendored into `skills/` and shipped into your `.claude/skills/` by `apply`, versioned and released alongside the tooling they drive. See [ADR 0004](docs/adr/0004-seedling-owns-skill-content.md).
- **Quality gates enforced by hooks, not convention** — [.claude/settings.json](.claude/settings.json) wires Prettier and ESLint to run on every file Claude writes or edits, and blocks Claude from ending a turn if lint or tests fail. See [docs/agents/quality-gate-hooks.md](docs/agents/quality-gate-hooks.md).
- **Environment verified before the first edit** — a `SessionStart` hook checks the Node version and that dependencies actually resolve, and points at `npm run setup` if not. See [docs/agents/quality-gate-hooks.md](docs/agents/quality-gate-hooks.md).
- **Local issue tracker** — specs and tickets live as markdown files under `.seed/`, no external tracker required. See [docs/agents/issue-tracker.md](docs/agents/issue-tracker.md).
- **A worked-out workflow** — how an idea becomes a spec, tickets, commits with a `Ticket:` trailer, and what to do when something unexpected turns up mid-ticket. See [docs/WORKFLOW.md](docs/WORKFLOW.md).
- **Domain docs convention** — a place for a glossary (`CONTEXT.md`) and architecture decision records (`docs/adr/`) that agents are expected to read before making changes. See [docs/agents/domain.md](docs/agents/domain.md).
- **Opt-in agent memory** — an append-only log of lessons past sessions paid for, surfaced automatically when a ticket is claimed. Ships `inactive`: nothing is recorded or shown until you run `npm run seed:memory-state -- active`. See [docs/agents/memory.md](docs/agents/memory.md).

> [!NOTE]
> The quality gate hooks only run inside Claude Code. If you're editing outside it, run `npm run format && npm run lint` yourself before committing.

## Getting started

### Prerequisites

- Node.js 22+ (required by `.seed/ui`'s live-reload, which relies on recursive `fs.watch` — reliable on Linux only from Node 22 onward)
- [Claude Code](https://claude.com/claude-code)

## Project structure

```
.
├── .claude/settings.json   # hooks: format/lint on edit, lint+test gate on Stop
├── bin/seedling.mjs          # `npx seedling apply` entrypoint, for consumers
├── CLAUDE.md                # instructions Claude reads at the start of every session
├── CONTEXT.md                # domain glossary (empty until the project needs one)
├── dist/                     # generated by `npm run build`, gitignored, never committed
├── docs/
│   ├── adr/                  # architecture decision records
│   └── agents/                # how the agent skills should use this repo's conventions
├── scripts/                  # build/apply/release tooling, tracker, plus tests
├── skills/                   # the vendored agent Skill set (ADR 0004), shipped as one tree
└── .seed/                     # local issue tracker (one directory per feature)
```

## Available scripts

These are seedling's own maintainer-facing scripts — for the consumer-facing `npx seedling apply`, see [Adding seedling to an existing project](#adding-seedling-to-an-existing-project) above.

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
| `npm run seed:memory-state`       | Toggles the agent-memory feature's activation state |
| `npm run seed:validate-memory`    | Validates the agent-memory log's schema and secrets |
| `npm run seed:remember`           | Appends one entry to the agent-memory log           |
| `npm run seed:ui`                 | Serves the local tracker viewer                     |
| `npm run build`                   | Builds `dist/` from the manifest                    |
| `npm run release`                 | Tags the next major/minor/patch release             |
| `npm run release:template-branch` | Rebuilds the `template` branch from a fresh `dist/` |
| `npm run skills:sync`             | Regenerates `.claude/skills/` from `skills/`        |

## Documentation

- [docs/WORKFLOW.md](docs/WORKFLOW.md) — the tutorial: the four phases, the commands, and the findings rule. Start here.
- [CLAUDE.md](CLAUDE.md) — instructions Claude reads at the start of every session
- [docs/agents/](docs/agents/) — how the issue tracker, domain docs, and quality gates are meant to be used
- [docs/explainers/](docs/explainers/) — human-facing explainer snapshots of shipped features, produced by `/explain`; the reference docs above stay authoritative
- [docs/adr/](docs/adr/) — architecture decision records, added as decisions get made
- [ADR 0001](docs/adr/0001-distribution-via-git-url-dependency.md) — why seedling ships as a git-URL dependency with a curated `dist/` and a manual apply script, instead of an npm registry package or a git submodule/subtree
- [ADR 0004](docs/adr/0004-seedling-owns-skill-content.md) — why seedling vendors the Skill set itself rather than shipping just a mechanism for fetching it
