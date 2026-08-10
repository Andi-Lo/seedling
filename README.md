# ai-starter

A personal template for starting new [Claude Code](https://claude.com/claude-code) projects with a working set of conventions already wired in: synced agent skills, enforced formatting/linting on every edit, a lightweight local issue tracker, and a place for domain documentation to live.

Use it via GitHub's **Use this template** button, or clone it directly:

```bash
git clone https://github.com/<you>/ai-starter.git my-project
cd my-project
npm install
```

## Features

- **Skills sync** — symlinks agent skills from a personal skills library (e.g. `~/.agents/skills`) into `~/.claude/skills`, so every project picks up the same skill set without copying files.
- **Quality gates enforced by hooks, not convention** — [.claude/settings.json](.claude/settings.json) wires Prettier and ESLint to run on every file Claude writes or edits, and blocks Claude from ending a turn if lint or tests fail. See [docs/agents/quality-gate-hooks.md](docs/agents/quality-gate-hooks.md).
- **Local issue tracker** — specs and tickets live as markdown files under `.scratch/`, no external tracker required. See [docs/agents/issue-tracker.md](docs/agents/issue-tracker.md).
- **Domain docs convention** — a place for a glossary (`CONTEXT.md`) and architecture decision records (`docs/adr/`) that agents are expected to read before making changes. See [docs/agents/domain.md](docs/agents/domain.md).

> [!NOTE]
> The quality gate hooks only run inside Claude Code. If you're editing outside it, run `npm run format && npm run lint` yourself before committing.

## Getting started

### Prerequisites

- Node.js 18+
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
├── CLAUDE.md                # instructions Claude reads at the start of every session
├── CONTEXT.md                # domain glossary (empty until the project needs one)
├── docs/
│   ├── adr/                  # architecture decision records
│   └── agents/                # how the agent skills should use this repo's conventions
├── scripts/                  # tracker and skills-sync tooling, plus their tests
└── .scratch/                  # local issue tracker (one directory per feature)
```

## Available scripts

| Script                      | Description                                    |
| --------------------------- | ---------------------------------------------- |
| `npm run format`            | Formats the repo with Prettier                 |
| `npm run format:check`      | Checks formatting without writing              |
| `npm run lint`              | Lints with ESLint                              |
| `npm run test:scripts`      | Runs the test suite for `scripts/`             |
| `npm run sync-skills`       | Symlinks agent skills into `~/.claude/skills`  |
| `npm run scratch:new-issue` | Scaffolds a new issue file under `.scratch/`   |
| `npm run scratch:validate`  | Validates issue frontmatter across `.scratch/` |
| `npm run scratch:index`     | Regenerates `.scratch/INDEX.md`                |

## Documentation

- [CLAUDE.md](CLAUDE.md) — instructions Claude reads at the start of every session
- [docs/agents/](docs/agents/) — how the issue tracker, domain docs, and quality gates are meant to be used
- [docs/adr/](docs/adr/) — architecture decision records, added as decisions get made
