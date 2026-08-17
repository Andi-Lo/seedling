# Seedling

A personal template for starting new [Claude Code](https://claude.com/claude-code) projects with a working set of conventions already wired in: synced agent skills, enforced formatting/linting on every edit, a lightweight local issue tracker, and a place for domain documentation to live.

There are two ways to get it, depending on whether you're starting a project or already have one. Both start from the exact same curated set of files — see [ADR 0001](docs/adr/0001-distribution-via-git-url-dependency.md) for why.

## Starting a fresh project

Use GitHub's **Use this template** button — it clones from seedling's `template` branch, which carries only the generic tooling (no seedling's own tickets, glossary, or README):

```bash
git clone https://github.com/<you>/seedling.git my-project
cd my-project
npm install
```

## Adding seedling to an existing project

Add seedling as a git-URL dependency pinned to a release tag, then run the apply script:

```bash
npm install --save-dev "seedling@github:<owner>/seedling#<tag>"
npx seedling apply
```

`npm install` triggers seedling's `prepare` script, which builds a `dist/` containing only the generic tooling tier. `npx seedling apply` then copies `dist/`'s files into your repo: creating anything missing, and merging seedling's `scripts`/`devDependencies` into your `package.json` without touching anything else in it (your own `name`, `dependencies`, and any scripts/deps seedling doesn't own are left alone).

If your npm setup gates install/lifecycle scripts behind an allowlist, `npm install` will warn that seedling's `prepare` script wasn't run and needs approval. Approving it after the fact isn't enough on its own — npm only re-links/reinstalls packages whose resolution actually changed, so a package already sitting in `node_modules` with a blocked `prepare` script won't get it re-run just because you approved it. Force a fresh install of the package once it's approved:

```bash
rm -rf node_modules/seedling
npm install
```

If `node_modules/seedling/dist` is still missing after that (on a pinned tag older than the fix for this), it's because seedling shipped without a `.npmignore` — npm's git-dependency packing step falls back to `.gitignore` when none exists, which excludes `/dist/` and strips the freshly-built output right back out before it reaches you. Pin a tag that includes the `.npmignore` fix (see [ADR 0001](docs/adr/0001-distribution-via-git-url-dependency.md)); there's no consumer-side workaround for this one.

### Updating later

Bump the pinned tag in your `package.json` and re-run:

```bash
npm install --save-dev "seedling@github:<owner>/seedling#<newer-tag>"
npx seedling apply
```

`apply` never silently overwrites a file you've customized. On every run it checks each seedling-owned file against a checksum recorded the last time `apply` touched it (in `.seedling-version`, written to your repo root): unchanged since last apply → updated to the new version; edited locally → left alone and printed in a `skipped` report for you to review and reconcile by hand. Once a file diverges, it stays opted out of automatic updates going forward.

### Contributing a fix back

If applying to a real project surfaces a gap in the generic tooling itself (not something specific to that project), fix it here rather than patching the consumer's copy — the file is meant to be updatable, and a local patch just becomes silent drift the next `apply` will skip. Land the fix, cut a new release (below), and re-apply in the consumer.

## Releasing

Every change consumers should receive needs a tagged release — there's no continuous propagation.

```bash
git tag -a v1.2.0 -m "v1.2.0: <what changed>"
git push origin v1.2.0
```

If the change should also reach fresh `git clone`s via GitHub's **Use this template** button, rebuild the `template` branch from the same tag and push it:

```bash
npm run release:template-branch
git push origin template
```

`release:template-branch` never pushes on its own — it only rebuilds the local branch — so a consumer-only fix (no fresh-scaffold impact) can skip this step.

## Features

- **Skills sync** — symlinks agent skills from a personal skills library (e.g. `~/.agents/skills`) into `~/.claude/skills`, so every project picks up the same skill set without copying files.
- **Quality gates enforced by hooks, not convention** — [.claude/settings.json](.claude/settings.json) wires Prettier and ESLint to run on every file Claude writes or edits, and blocks Claude from ending a turn if lint or tests fail. See [docs/agents/quality-gate-hooks.md](docs/agents/quality-gate-hooks.md).
- **Local issue tracker** — specs and tickets live as markdown files under `.seed/`, no external tracker required. See [docs/agents/issue-tracker.md](docs/agents/issue-tracker.md).
- **Domain docs convention** — a place for a glossary (`CONTEXT.md`) and architecture decision records (`docs/adr/`) that agents are expected to read before making changes. See [docs/agents/domain.md](docs/agents/domain.md).

> [!NOTE]
> The quality gate hooks only run inside Claude Code. If you're editing outside it, run `npm run format && npm run lint` yourself before committing.

## Getting started

### Prerequisites

- Node.js 22+ (required by `.seed/ui`'s live-reload, which relies on recursive `fs.watch` — reliable on Linux only from Node 22 onward)
- [Claude Code](https://claude.com/claude-code)

### Sync your skills library

Copy [.env.example](.env.example) to `.env` and point it at your skills library:

```bash
cp .env.example .env
```

```
SKILLS_SOURCE_DIR="C:\Users\<you>\.agents\skills"
SKILLS_TARGET_DIR="C:\Users\<you>\.claude\skills"
```

Then run:

```bash
npm run sync-skills
```

Pass `--dry-run` to preview the plan without touching the filesystem, or `--prune` to remove dangling links whose source skill no longer exists.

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
├── scripts/                  # build/apply/release tooling, tracker, skills-sync, plus tests
└── .seed/                     # local issue tracker (one directory per feature)
```

## Available scripts

These are seedling's own maintainer-facing scripts — for the consumer-facing `npx seedling apply`, see [Adding seedling to an existing project](#adding-seedling-to-an-existing-project) above.

| Script                            | Description                                         |
| --------------------------------- | --------------------------------------------------- |
| `npm run format`                  | Formats the repo with Prettier                      |
| `npm run format:check`            | Checks formatting without writing                   |
| `npm run lint`                    | Lints with ESLint                                   |
| `npm run test:scripts`            | Runs the test suite for `scripts/`                  |
| `npm run sync-skills`             | Symlinks agent skills into `~/.claude/skills`       |
| `npm run seed:new-issue`          | Scaffolds a new issue file under `.seed/`           |
| `npm run seed:validate`           | Validates issue frontmatter across `.seed/`         |
| `npm run seed:index`              | Regenerates `.seed/INDEX.md`                        |
| `npm run build`                   | Builds `dist/` from the four-tier manifest          |
| `npm run release:template-branch` | Rebuilds the `template` branch from a fresh `dist/` |

## Documentation

- [CLAUDE.md](CLAUDE.md) — instructions Claude reads at the start of every session
- [docs/agents/](docs/agents/) — how the issue tracker, domain docs, and quality gates are meant to be used
- [docs/adr/](docs/adr/) — architecture decision records, added as decisions get made
- [ADR 0001](docs/adr/0001-distribution-via-git-url-dependency.md) — why seedling ships as a git-URL dependency with a curated `dist/` and a manual apply script, instead of an npm registry package or a git submodule/subtree
