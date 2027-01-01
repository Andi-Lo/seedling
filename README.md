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
- **close** — `seed.mjs close` checks every acceptance criterion and the Built section, runs the gate, and commits. After the last Issue, `/seed review` reviews the Batch's diff on Correctness and Standards, plus Architecture unless the diff changes no structure (over an Effort's whole history), and gives every finding a verdict; the Batch then applies every fix: a fix that changes behaviour through `/seed fix`, every other in one commit per Issue.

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
| Judge an Effort's architecture over its history     | `/seed review feature <slug>`                           |
| Keep a lesson the next session shouldn't re-pay for | `/seed remember`, once memory is active                 |
| Abandon an Issue                                    | `seed.mjs close <path> --status wontfix`                |
| Handle incoming bugs and requests you didn't write  | `/seed triage`                                          |
| Find the right command for anything else            | `/seed help <question>`                                 |

The Batch's start/close details live in [the tracker doc](.claude/skills/seed/docs/issue-tracker.md), the findings rule in [`/seed fix`](.claude/skills/seed/reference/fix.md#the-findings-fork), and context handling in [the router](.claude/skills/seed/SKILL.md#context-handling).

## Getting started

### Prerequisites

- Node.js 22+ (required by the tracker UI's live-reload, which relies on recursive `fs.watch` — reliable on Linux only from Node 22 onward)
- git
- A Host: [Claude Code](https://claude.com/claude-code), GitHub Copilot, [pi](https://github.com/earendil-works/pi), or [Google Antigravity](https://antigravity.google). Pi also requires Bash for Seedling's shell commands.

### Adding seedling to a project

Run `sync` from inside the repository, pinned to a release tag:

```bash
npx -y github:Andi-Lo/seedling#<vX.X.X> sync
```

It works in any repository, with or without a `package.json`, and installs at the git root. Seedling is not a dependency: `sync` copies the **Seed bundle** into your repo and `npx` discards the package afterwards. Commit the result, so every worktree, cloud session and CI job runs the version the branch pins.

With no flag, `sync` selects Claude Code, as does `sync --claude`. It replaces these Seedling-owned paths on every run:

- `.claude/skills/seed/` — the bundle: the `/seed` Skill, its scripts, and the harness docs.
- `.claude/rules/seedling.md` — seedling's own instructions, loaded at launch alongside your `CLAUDE.md`.
- The **Frozen hook block** in `.claude/settings.json` — one entry per hook event, running the bundle. Your own hooks stay where they are.

Seedling leaves your `package.json`, `.gitignore`, `CLAUDE.md`, `AGENTS.md`, and lint and format configuration alone.

It also creates the paths that are yours, once, and never touches them again: `.seed/issues/`, `.seed/memory/`, `.seed/config.json` (your quality-gate steps and other settings), `.seed/.local/` (machine-local state, ignored by its own `.gitignore`), `.seed/.gitattributes`, `CONTEXT.md`, and `docs/adr/`.

### Using pi

Select the pi Host when you install or update:

```bash
npx -y github:Andi-Lo/seedling#<vX.X.X> sync --pi
```

This writes only these Seedling-owned paths under `.pi/`:

- `.pi/skills/seed/` — the Seed bundle, with its paths rewritten for pi and its release tag in `VERSION`.
- `.pi/APPEND_SYSTEM.md` — the always-on rules, generated from the same source as the Claude rules.
- `.pi/extensions/seed/index.js` — the entry that loads the Host shim from the bundle.

Keep your additions outside those paths. Sync preserves your other pi extensions and settings; a pi-only run writes nothing under `.claude/`. Treat `.pi/APPEND_SYSTEM.md` as Seedling-owned: sync replaces the whole file. Put your own instructions in `AGENTS.md`.

Trust the project resources when pi asks. After an update, wait until the session is idle and run `/reload`, or start a new pi terminal. The shim has been smoke-tested with pi 1.4.0; the release checklist checks the installed version's API.

In the interactive terminal, `/seed <command>` runs the workflow. Type `/seed ` to see Seed commands with descriptions, or `/seed re` to filter them. Press Tab to request completions. `/skill:seed <command>` also works. In print, JSON, and RPC modes, an input transform expands `/seed` to `/skill:seed` without registering an interactive command.

Pi supplies the model and credentials you select; Seedling chooses neither. The Host shim runs the existing hook dispatcher for guards, post-edit checks, session setup, and the Stop gate. A failing Stop gate requests at most two continuations per user turn, then prints the failing output and lets pi settle. `seed.mjs close` still refuses work that fails the gate.

Seedling requires no subagent extension. If your Host has subagents, the workflow can delegate; otherwise it works inline and runs review axes sequentially. On a Host without hooks, the rules and scripts still enforce the workflow. No hook check is duplicated in `start` or `close`.

To install both Hosts, use `sync --claude --pi`. Their copies share `.seed/` tracker data and use distinct session identities. Re-running the same command with the same tag changes nothing. Use `node .pi/skills/seed/scripts/seed.mjs <command>` for direct CLI calls from a pi installation.

### Using Google Antigravity

Select the Google Antigravity Host when you install or update:

```bash
npx -y github:Andi-Lo/seedling#<vX.X.X> sync --google
```

This writes only these Seedling-owned paths under `.agents/`:

- `.agents/skills/seed/` — the Seed bundle, with its paths rewritten for `.agents/` and its release tag in `VERSION`. Antigravity discovers it automatically and exposes `/seed <command>`.
- `.agents/rules/seedling.md` — the always-on rules (`trigger: always_on`), generated from the same source as the Claude and pi rules.
- The `seedling` entry in `.agents/hooks.json` — registers `SessionStart`, `PreToolUse`, `PostToolUse`, and `Stop` through `seed.mjs google-hook <Event>`. Your own hook definitions in `.agents/hooks.json` stay untouched.

Sync leaves your other `.agents/skills/`, `.agents/rules/`, `AGENTS.md`, `GEMINI.md`, and `CLAUDE.md` alone; a `--google`-only run writes nothing under `.claude/` or `.pi/`. Trust the workspace when Antigravity prompts so project hooks can run.

`seed.mjs google-hook` translates Antigravity's camelCase payloads and tool names (`run_command`, `read_file`, `write_file`, `edit_file`, plus legacy IDE tool names) into Seedling's existing hook dispatcher and returns Antigravity's expected JSON responses. A failing Stop gate requests at most two continuations per user turn, then prints the failing output to stderr and lets Antigravity settle. `seed.mjs close` still refuses work that fails the gate.

Host flags combine freely (`sync --claude --google`, `sync --pi --google`, or all three); all installed Hosts share `.seed/` tracker data. Use `node .agents/skills/seed/scripts/seed.mjs <command>` for direct CLI calls from a Google Antigravity installation.

### Updating later

Re-run `sync` with the new tag:

```bash
npx -y github:Andi-Lo/seedling#<vX.X.X> sync
```

Use the same host flags you installed with: `--claude`, `--pi`, `--google`, or any combination. With no flag, only the Claude installation updates.

The report names each host's paths, starting with `wrote`, `created` or `removed`, or reads `Already up to date.` When Claude or Google is selected, an invalid `.claude/settings.json` or `.agents/hooks.json` stops the run before anything is written.

Because `sync` replaces the bundle, don't edit it. Put project settings in `.seed/config.json`, project additions to a harness doc in `docs/agents/<name>.md` next to the bundle's `<name>.md`, and your instructions in `CLAUDE.md`. Project additions are optional; `docs/agents/` may be absent.

Workflow commands and the Batch review's Architecture axis read your architecture from four sources:

- the architecture document, root `ARCHITECTURE.md` by default;
- the ADR directory, `docs/adr/` by default;
- each `AGENTS.md` or `CLAUDE.md` in a folder the work touches, or in any folder above it;
- `CONTEXT.md`, for domain terms.

A quoted convention from the document, a quoted decision line from an ADR, or a quoted rule from a nested `AGENTS.md` or `CLAUDE.md` can block a review. To keep the document or the ADRs elsewhere, add `docs.architecture` or `docs.adr` to your existing `.seed/config.json`, keeping your other settings:

```json
{
  "docs": {
    "architecture": "docs/architecture.md",
    "adr": "docs/decisions"
  }
}
```

`docs.architecture` names a file and `docs.adr` a directory, each relative to the repository root, with any name. Workflow commands read the configured path and report a configuration error if it is missing or the setting is invalid. Without an override, they read the default if present and otherwise continue without it. The document-architecture method writes to the same destination and may create it when missing. `seed.mjs validate` and `seed.mjs close` warn about any other `docs` key, such as a misspelt `docs.ADR`. `.claude/skills/seed/docs/architecture-document.md` holds the full rule.

## Structure

A Claude installation gives you this structure. A pi installation substitutes the `.pi/` paths listed in [Using pi](#using-pi), and a Google Antigravity installation substitutes the `.agents/` paths listed in [Using Google Antigravity](#using-google-antigravity); `.seed/` and the domain docs are shared.

```
.
├── .claude/
│   ├── settings.json       # the frozen hook block, plus any hooks of your own
│   ├── rules/seedling.md   # seedling's instructions, written by sync
│   └── skills/seed/        # the Seed bundle: Skill, scripts, harness docs
├── .seed/
│   ├── config.json         # your gate steps and settings
│   ├── issues/             # the Issue tracker: one folder per feature
│   ├── memory/             # the agent-memory log
│   └── .local/             # INDEX.md, sessions and caches; ignores itself
├── CONTEXT.md              # domain glossary, ready for your domain wording
└── docs/adr/               # architecture decision records; docs.adr can move them
```

## Releasing

Every change consumers should receive needs a tagged release — there's no continuous propagation.

### Release checklist

- Run `npm run lint` and `npm run test:scripts`.
- Install the candidate into a scratch Git repository with `node /path/to/seedling/bin/seedling.mjs sync --pi`; run it twice and confirm the second run reports `Already up to date.`
- Start a real pi session in that repository and trust its project resources. Record the pi version and confirm the always-on rules load. Check `/seed` discovery, described subcommand completions, `/seed help`, and `/skill:seed help`.
- Exercise the shim in that scratch session: confirm a `.env` write is blocked and Bash reports matching `SEED_SESSION_ID` and `PI_SESSION_ID`. Add an intentionally failing gate step to the scratch `.seed/config.json`; confirm at most two Stop continuations and visible failure output. Confirm `seed.mjs close` refuses the failing gate, then remove the temporary step.
- Smoke-test `/seed help` and `/skill:seed help` in print and JSON modes. Use a configured provider or a scripted localhost provider; record the result before tagging. Pi's extension API can change independently of Seedling.

### Tag and publish

```bash
# <major | minor | patch>
npm run release -- <patch> "<what changed>"
git push origin master <the tag it printed>
```

`npm run release` takes `major`, `minor`, or `patch` and a required message. From a clean `master`, it computes the next version from Git tags and updates `package.json`, `package-lock.json`, and `.claude/skills/seed/VERSION`, commits the version files, and tags that commit. Review the release commit and tag, then push both.

### Bump the consumers

List your consumer checkouts as absolute paths in `consumers.json` in the main seedling checkout; `consumers.example.json` shows the shape, and every worktree reads the main checkout's copy.

```bash
npm run bump-consumers -- --dry-run   # what each consumer would do; changes nothing
npm run bump-consumers                # the newest tag on origin
npm run bump-consumers -- v5.2.1      # a specific tag
```

Each consumer gets the tag on a `seedling/vX.Y.Z` branch: its `seed:sync` pin moves to the tag, `npm run seed:sync` runs, and the result is committed. The default branch fast-forwards onto it when it is checked out, clean and unmoved, and the release is not major. The script never pushes, so push each consumer that reports `merged`. Any other status leaves the branch with its reason; `/bump-consumers` runs the same command and settles those with an agent.

## Available scripts

These are the scripts in seedling's own `package.json`. A consumer's `package.json` gets none; it reaches the same commands as `node .claude/skills/seed/scripts/seed.mjs <command>`.

| Script                             | Description                                         |
| ---------------------------------- | --------------------------------------------------- |
| `npm run setup`                    | Verifies the Node version and installs dependencies |
| `npm run reap`                     | Removes local branches/worktrees merged to default  |
| `npm run sync-default-branch`      | Brings a worktree's branch up to date with default  |
| `npm run bump-consumers`           | Bumps each checkout in `consumers.json` to a tag    |
| `npm run collect-candidates`       | Ranks lessons across the `consumers.json` checkouts |
| `npm run format`                   | Formats the repo with Prettier                      |
| `npm run format:check`             | Checks formatting without writing                   |
| `npm run lint`                     | Lints with ESLint                                   |
| `npm run test:scripts`             | Runs the test suite for `scripts/`, both tiers      |
| `npm run test:scripts:fast`        | Runs the fast tier, 10 s budget per file            |
| `npm run test:scripts:integration` | Runs the `*.integration.test.mjs` tier              |
| `npm run seed:new-issue`           | Scaffolds a new issue file under `.seed/`           |
| `npm run seed:draft`               | Captures a zero-decision Draft under `.seed/`       |
| `npm run seed:validate`            | Validates issue frontmatter across `.seed/`         |
| `npm run seed:index`               | Regenerates `.seed/.local/INDEX.md`                 |
| `npm run seed:start`               | Claims a ticket and binds it to this session        |
| `npm run seed:close`               | Verifies, closes, and commits a ticket              |
| `npm run seed:check-structure`     | Warns about crowded or new folders on this branch   |
| `npm run seed:memory-state`        | Toggles the agent-memory feature's activation state |
| `npm run seed:validate-memory`     | Validates the agent-memory log's schema and secrets |
| `npm run seed:remember`            | Appends one entry to the agent-memory log           |
| `npm run seed:lessons`             | Counts how often each memory lesson was applied     |
| `npm run seed:ui`                  | Serves the local tracker viewer                     |
| `npm run release`                  | Tags the next major/minor/patch release             |

## Documentation

- [How the workflow runs](#how-the-workflow-runs) — the tutorial above: the four phases and which command to reach for. Start here.
- [.claude/skills/seed/SKILL.md](.claude/skills/seed/SKILL.md) — the `/seed` router, its command table, and the shared tracker conventions
- [ARCHITECTURE.md](ARCHITECTURE.md) — the v5 layout and the structural conventions a Batch review checks placement against
- [.claude/rules/seedling.md](.claude/rules/seedling.md) — seedling's own instructions, loaded at launch alongside `CLAUDE.md`
- [.claude/skills/seed/docs/](.claude/skills/seed/docs/) — how the issue tracker, domain docs, and quality gates are meant to be used
- [docs/explainers/](docs/explainers/) — human-facing explainer snapshots of shipped features, produced by `/explain`; the reference docs above stay authoritative
- [docs/adr/](docs/adr/) — architecture decision records, added as decisions get made
- [ADR 0010](docs/adr/0010-seedling-writes-only-paths-it-owns.md) — why seedling writes only paths it owns and replaces them wholesale on every `sync`, instead of merging into your files
- [ADR 0011](docs/adr/0011-the-workflow-ships-as-one-seed-skill-bundle.md) — why the whole workflow ships as one committed Skill, the Seed bundle
- [ADR 0016](docs/adr/0016-the-batch-is-the-unit-of-work-and-review.md) — why one session works a Batch of Issues and one review covers its whole diff
- [ADR 0004](docs/adr/0004-seedling-owns-skill-content.md) — why seedling vendors the Skill set itself rather than shipping just a mechanism for fetching it
