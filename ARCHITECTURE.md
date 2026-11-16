# Architecture Overview: seedling

> **New to seedling?** Read Context and Scope, Goals and Non-Goals, and Architecture Overview.
> **Placing a file or reviewing a Batch?** Read Structural Conventions and the Transition note.
> **Weighing a design change?** Also read Key Decisions.

_Last reviewed: 2026-10-30_

This document describes the v5 layout that [ADR 0010](docs/adr/0010-seedling-writes-only-paths-it-owns.md) and [ADR 0011](docs/adr/0011-the-workflow-ships-as-one-seed-skill-bundle.md) decide. Much of the repository still has its v4 layout; the [Transition note](#transition-note) says which paths those are and where a new file goes meanwhile.

## Context and Scope

Seedling is an agent workflow and a markdown issue tracker that installs into other repositories. A developer works through a Host — Claude Code, GitHub Copilot, or pi — to grill a plan, write a spec, cut Issues, work them as a Batch, review, and land. Its domain terms (**Seed bundle**, **Sync**, **Batch**, **Built section**, **Consumer config**, …) are defined in [CONTEXT.md](CONTEXT.md) and are used here without redefinition.

```mermaid
flowchart LR
    Dev[Developer] --> Agent[Host: Claude Code / Copilot / pi]
    Agent -->|/seed command| Bundle[Seed bundle]
    Agent -->|hook events| Hooks[Frozen hook block or Host shim]
    Hooks --> Bundle
    Bundle -->|reads and writes| Data[.seed/ consumer data]
    Installer[Installer: sync, migrate] -->|writes wholesale| Bundle
    Installer -->|creates once| Data
```

_System context: one consumer repository with seedling installed. The installer runs from `npx` and is the only part that never lands in the consumer's tree._

## Goals and Non-Goals

**Goals**

- An update replaces what seedling owns and touches nothing else, so it never leaves a conflict.
- The same workflow runs in any repository that has `node`, with or without a `package.json`.
- Every Host runs the same Seed bundle; each host's adapter calls the same hook dispatcher.
- Rules and scripts carry the workflow on Hosts without hooks or subagents.
- Seedling runs on exactly what it ships: the bundle is source and artifact at once.

**Non-goals**

- Merging into files the consumer also edits. The **Frozen hook block** in `.claude/settings.json` is the one exception, because Claude Code reads hooks from nowhere else.
- A build step, a generated bundle, or a mirror of the Skill source.
- A separately installed plugin or pi package, or publishing to the npm registry. The pi Host shim ships as committed source through `sync --pi`.
- A general Skill library shipped to consumers. Skills outside the workflow leave seedling; a maintainer-only project skill stays in its own folder and never ships.

## Architecture Overview

```mermaid
flowchart TB
    subgraph repo[seedling repository]
        Bin[bin/ entry] --> Inst[installer]
        subgraph bundle[.claude/skills/seed/]
            Router[SKILL.md router] --> Ref[reference/]
            Router --> Docs[docs/]
            Entry[scripts/seed.mjs] --> Features[scripts/ features]
        end
        Maint[maintainer tooling, tests, tracker data, ADRs]
    end
    Inst -->|sync copies minus tests and rewrites host paths| ConsumerBundle[consumer .claude/skills/seed/ or .pi/skills/seed/]
```

_Component view of seedling's own repository: what ships (the bundle, through the installer) and what never does._

- **The Seed bundle** has one source at `.claude/skills/seed/`. Sync copies it to each selected Host's skill path and rewrites paths at that boundary. Its router is the `/seed` Skill; agents, hooks, and people reach its code through `scripts/seed.mjs <command>`.
- **The installer** exposes `sync` and `migrate` through the `bin/` entry, run by `npx -y github:Andi-Lo/seedling#<tag>`. It is never copied into a project, and `migrate`'s knowledge of v4 sits in one frozen data table inside it.
- **Seedling-written paths outside the bundle** depend on the selected Host. Claude uses `.claude/rules/seedling.md` and the **Frozen hook block**. Pi uses `.pi/APPEND_SYSTEM.md` and `.pi/extensions/seed/index.js`. The rules share one source in the bundle.
- **The Host shim** lives in the bundle's `scripts/pi/` feature. The discovered JavaScript entry loads its unbuilt `.mjs` source and supplies Pi's Bash factory. Pure functions translate events and dispatcher answers; the shim runs the dispatcher in a subprocess. Bash and dispatcher calls carry the same `SEED_SESSION_ID`.
- **Command discovery** registers `/seed` during pi's interactive session startup. Completions read the router's Commands table. Print, JSON, and RPC modes retain an input alias; `/skill:seed` works in every mode.
- **Hook portability** keeps checks in the dispatcher, not in host-specific copies or tracker `start` and `close`. A failing Stop gate requests at most two continuations per turn. `close` runs the same gate even when a Host has no hooks. With no subagents, the workflow runs inline and reviews its axes sequentially.
- **Consumer paths** are created once by `sync` and never written again: `.seed/issues/`, `.seed/memory/`, **Consumer config** (`.seed/config.json`), `.seed/.local/` with its own `.gitignore`, the nested `.seed/.gitattributes`, `CONTEXT.md`, and `docs/adr/`.
- **Maintainer-only material** never ships: the installer and `bin/`, the tests, seedling's own tracker data, ADRs, glossary, this file, and the README.

## Structural Conventions

The limits — how many files a branch may add to one folder, and which folders are exempt — live under `structure` in **Consumer config**, [`.seed/config.json`](.seed/config.json), with defaults in the bundle. `npm run seed:check-structure` warns when a branch crosses them, `seed:close` prints its warnings, and the Batch review blocks on any left standing. An exemption carries its reason there. The conventions below say how each area groups its files and what to do when a folder outgrows its limit.

### The Seed bundle

| Area                   | Holds                                                                                                                                                                                                                                                                                                 | Grouped by                                                                          | When it grows                                                                                                                                                                 |
| ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `.claude/skills/seed/` | `SKILL.md` (the router and the shared tracker conventions), `VERSION`, the vendored Skills' `LICENSE`, and the folders below                                                                                                                                                                          | Fixed shape from ADR 0011                                                           | Nothing else goes at this level.                                                                                                                                              |
| `reference/`           | One file per **Seed command** and one per method the commands load, each named after it, plus branch files: one path of a command or method that only one outcome or one sub-agent reads, named `<parent>-<branch>.md` after the command or method file that links to it from the point that takes it | Flat, one file per command, method, or branch                                       | Stays flat by design: the router's command table is its index, and each branch file hangs off a listed file. It needs an exemption with that reason once it passes the limit. |
| `docs/`                | The Harness docs, one file per topic                                                                                                                                                                                                                                                                  | Flat, by topic                                                                      | Stays flat: a consumer's Project doc is found by mirroring the filename at `docs/agents/<name>.md`.                                                                           |
| `scripts/`             | `seed.mjs`, the one entry point, and one folder per feature                                                                                                                                                                                                                                           | By feature: `tracker/`, `memory/`, `gate/`, `hooks/`, `ui/`, `instructions/`, `pi/` | A new feature gets its own folder beside these. No folder groups by location or kind, such as `lib/` or `utils/`.                                                             |
| `scripts/<feature>/`   | That feature's code, its tests beside it as `*.test.mjs`, and its vendored libraries (`ui/` only)                                                                                                                                                                                                     | By module, test beside module                                                       | Past the limit, group by sub-concern (for example `tracker/close/`), named after the concern, never after a kind of file.                                                     |

Every code file in the bundle starts with an `eslint-disable` header. The core has no third-party runtime dependency; the Host shim receives Pi's API from the discovered extension entry. Code resolves the consumer repository root from the working directory, not from its own file location. Bundle resources, such as the router used for completions, resolve relative to their module. `sync` copies the bundle without its `*.test.mjs` files.

### Consumer paths

| Area                           | Holds                                                                                                                                | Grouped by                                           | When it grows                                                  |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------- | -------------------------------------------------------------- |
| `.seed/issues/<feature-slug>/` | A spec and its Issues, plus any research the Feature produced (`research/`)                                                          | One folder per Feature, `issues/NN-<slug>.md` inside | Exempt: a Feature's Issues accumulate in one folder by design. |
| `.seed/memory/`                | The append-only memory log and its state file                                                                                        | Fixed files                                          | Never grows by file count.                                     |
| `.seed/.local/`                | Session bindings, the gate cache, `INDEX.md`, the UI's data file, the improvement cycle's lock, declined record, and candidates file | Flat, machine-local, ignored by its own `.gitignore` | Never committed, so never counted.                             |
| `CONTEXT.md`, `docs/adr/`      | The consumer's glossary and decisions                                                                                                | The consumer's own                                   | Seedling creates them once and never writes them again.        |

Seedling never writes `package.json`, `.gitignore`, `.gitattributes`, lint or format configuration, `.nvmrc`, `CLAUDE.md`, `AGENTS.md`, or `.github/copilot-instructions.md`.

### Maintainer-only

| Area                                                      | Holds                                                                        | Grouped by                             | When it grows                                                                                                                                                 |
| --------------------------------------------------------- | ---------------------------------------------------------------------------- | -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `bin/` and the installer                                  | `sync`, `migrate`, and `migrate`'s frozen v4 table                           | Apart from the bundle, which it copies | `migrate` and its table stay isolated, so v6 deletes them in one move.                                                                                        |
| Tests                                                     | Bundle tests beside the code they test; installer tests beside the installer | Beside their subject                   | A check that reads seedling's own repository — its README, ADRs, Harness docs, or manifest — never sits in the bundle, because the files it reads never ship. |
| `.seed/issues/`, `.seed/memory/`                          | Seedling's own tracker data and memory log                                   | As in any consumer                     | Same as consumer paths.                                                                                                                                       |
| `docs/adr/`, `CONTEXT.md`, `ARCHITECTURE.md`, `README.md` | Decisions, glossary, this overview, and the condensed workflow tutorial      | Flat; ADRs numbered                    | An ADR is never renumbered. A later change narrows or supersedes it in a dated note.                                                                          |
| `.claude/skills/<name>/` other than `seed`                | Maintainer-only project Skills, such as `bump-consumers`                     | One folder per Skill                   | Never synced: `sync` copies only the `seed` bundle.                                                                                                           |

#### Test tiers

A test file declares its tier by name. An integration test exercises a real boundary: it runs a command end to end (`seed.mjs`, `sync`, `seedling.mjs`), or tests seedling's own code against the real git or shell. It is named `*.integration.test.mjs`, and so is a shared fixture used only by integration tests. Every other `*.test.mjs` is fast, including a unit test that builds a git scratch repository only as its fixture: `step-cache` is fast, while `reap`, which deletes branches through git, is integration.

Two checks and review keep the names true. `test-tiers.test.mjs` fails when a fast file names a command entry point as a path, directly or through a shared fixture. `npm run test:scripts:fast` holds each fast file to a 10 s budget and fails one over it with a message to rename it or speed it up. Whether git is a test's subject or its fixture is a judgement for review. `npm run test:scripts:integration` runs the integration tier, and `npm run test:scripts` runs both. `scripts/lib/test-tiers.mjs` computes both lists from the names.

Source outside `.claude/skills/seed/` and the installer is maintainer-only. Sync generates the host-specific entries and rules named above; the `.pi/` bundle is an installed copy, not a second source tree.

## Transition note

v5 lands through the `seed-bundle` Issues, and the v4 paths stay until #07 retires the v4 distribution machinery: `scripts/` and `scripts/lib/`, and the manifest in `scripts/lib/dist-manifest.mjs`. Until then:

- A new file goes where the v5 conventions above put it. A file for an area that has not moved yet joins that area's v4 home and moves with it.
- `apply` ships v4 paths only. The tracker, the hooks, the Skills, the Harness docs and the `seed:*` npm scripts run from the bundle, which `sync` installs.
- v4's ownership terms in [CONTEXT.md](CONTEXT.md) (**Ownership class**, **Collision**, **Base**, …) describe `apply`, which still installs v4 consumers.

## Key Decisions

| Decision                                                                          | Why                                                                                         | Alternatives considered                                                        | Reference                                                                      |
| --------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ | ------------------------------------------------------------------------------ |
| Seedling writes only paths it owns and replaces them wholesale                    | An update needs no merge and no record of earlier writes                                    | Run from `node_modules/seedling`; ship as a plugin; keep the `template` branch | [ADR 0010](docs/adr/0010-seedling-writes-only-paths-it-owns.md)                |
| The workflow ships as one `/seed` Skill bundle                                    | Plain Skill names collided with user-level Skills, and 39 descriptions loaded every session | Prefix every Skill; bundle all 39; generate one `seed.mjs`                     | [ADR 0011](docs/adr/0011-the-workflow-ships-as-one-seed-skill-bundle.md)       |
| Architecture lives in conventions, not a map                                      | A module map predicts structure before code exists and misses flat dumps inside a module    | A placement map in the spec                                                    | [ADR 0016](docs/adr/0016-the-batch-is-the-unit-of-work-and-review.md)          |
| A rule that must hold everywhere lives in text, and `seed close` is the real gate | Hooks can be absent or disabled                                                             | Hooks as the only enforcement                                                  | [ADR 0007](docs/adr/0007-a-rule-that-must-hold-everywhere-lives-in-text.md)    |
| Seedling owns its workflow's Skill content                                        | Harness-coupled Skills must change with the harness                                         | Fetch Skills from upstream                                                     | [ADR 0004](docs/adr/0004-seedling-owns-skill-content.md), narrowed by ADR 0011 |

## Cross-Cutting Concerns

- **Portability:** the core needs only `node`; each Host supplies its own runtime and shell tools. The hook dispatcher normalises Claude-shaped and Copilot-shaped payloads and finds the repository from the payload's working directory. Pi's Host shim supplies Claude-shaped payloads. Host selection leaves model and credential selection to the Host.
- **Idempotency:** every hook gives the same decision and side effects when run twice, and running `sync` twice with one tag changes nothing.
- **Version pinning:** the tag passed to `sync` is the pin, recorded in the bundle's `VERSION`. There is no lockfile and no auto-update.
- **Formatting and lint in consumers:** a consumer's tools may scan the bundle. Each code file's `eslint-disable` header keeps lint quiet, and a formatter rewrite is lost on the next `sync`.

## Known Limitations / Open Questions

- Copilot support rests on behaviour its documentation describes but this repository has not yet tested (ADR 0010).
