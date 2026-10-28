---
State: effort
---

## Problem Statement

Updating seedling in a consumer project is painful, but not because of the version bump: raising
the tag and running `npx seedling apply` works. The pain is everything `apply` drags along. It
copies harness code into paths the consumer also uses (`scripts/`, `.claude/hooks/`,
`.seed/scripts/`) and merges into files the consumer edits (`package.json`, `.gitignore`,
`.prettierignore`, `.claude/settings.json`, gate configuration written as code). Each release can
leave a merge conflict, a collision with a consumer file of the same name, or a hook change to
reconcile by hand. `velato`'s own `scripts/setup.mjs` and `drafty`'s edit to
`scripts/lib/release.mjs` are the recorded cases.

Seedling also has to stay portable. The maintainer uses Claude Code at home and GitHub Copilot at
work, and some work repositories are Maven projects with no `package.json`. A harness that needs a
Node dependency, or that only one agent tool understands, does not reach them.

Inside the harness, 39 Skills ship flat into `.claude/skills/`. Their plain names collide with
user-level Skills of the same name, consumers add their own Skills beside them, and several
shipped Skills are not part of seedling's workflow at all.

## Solution

Seedling v5 writes only paths it owns and replaces them wholesale on every update ([ADR
0010](../../../docs/adr/0010-seedling-writes-only-paths-it-owns.md)). One command,
`npx -y github:Andi-Lo/seedling#<tag> sync`, installs or updates it in any repository, Node or
not. It writes the **Seed bundle**, two generated instruction files, and the **Frozen hook block**,
and creates missing consumer paths once.

The workflow ships as one Skill, `/seed <command>`, whose folder also holds the harness docs and
the code ([ADR 0011](../../../docs/adr/0011-the-workflow-ships-as-one-seed-skill-bundle.md)). The
folder is committed, so every worktree, cloud session, and CI job runs the version the branch pins.
Claude Code and Copilot both read the Skill, the instruction files, and the hook block.

A v4 consumer moves over with one `migrate` command that deletes only what v4's `apply` provably
wrote and hands everything else back to the consumer.

## User Stories

### Installing and updating

1. As a consumer, I want one command that installs seedling into a new or existing repository, so that there is a single way in to learn.
2. As a consumer, I want that command to work in a repository without a `package.json`, so that my Maven projects at work can use seedling.
3. As a consumer, I want to pin seedling by the release tag I pass to `sync`, so that I decide when my project moves to a new version.
4. As a consumer, I want the installed version recorded inside the bundle, so that I can see which version my project runs.
5. As a consumer, I want an update to replace seedling's own paths wholesale, so that no update ever leaves me a conflict to resolve.
6. As a consumer, I want `sync` to never write `package.json`, `.gitignore`, `.gitattributes`, lint or format configuration, `.nvmrc`, `CLAUDE.md`, `AGENTS.md`, or `.github/copilot-instructions.md`, so that my own files never change under me.
7. As a consumer, I want `sync` to create missing consumer paths (`.seed/issues/`, `.seed/memory/`, **Consumer config**, `CONTEXT.md`, `docs/adr/`) once and never write them again, so that a new project starts ready and an existing one keeps its data.
8. As a consumer, I want `sync` to report what it wrote and created, so that I can review the update as one diff.
9. As a consumer, I want running `sync` twice with the same tag to change nothing, so that re-running it is always safe.
10. As a consumer, I want my own Skills in `.claude/skills/` left alone, so that seedling's update never touches a Skill I wrote.
11. As a consumer, I want my own hooks in `.claude/settings.json` preserved, so that seedling's block coexists with mine.
12. As a consumer, I want `sync` to leave out seedling's own test files, so that my repository carries only what runs.
13. As a consumer, I want the install to run no npm lifecycle script, so that no install-script approval stands between me and an update.

### Working in a project

14. As a developer, I want `/seed` with no argument to show the workflow map and ask where I am, so that I find the right command without memorising them.
15. As a developer, I want `/seed help <question>` to pick a command for my situation, so that a question like "I have a bug report, what now?" gets a concrete answer.
16. As a developer, I want `/seed grill`, `spec`, `tickets`, `implement`, and `fix` to run the pipeline as today's Skills do, so that my workflow survives the move.
17. As a developer, I want `/seed explore`, `research`, `prototype`, and `handoff` for the detours, so that the on-ramps and side paths stay available.
18. As a developer, I want `/seed review`, `remember`, `triage`, `orchestrate`, and `explain`, so that review, memory, triage, batch runs, and explainers stay available.
19. As a developer, I want `/seed architecture` to survey module depth and placement drift, so that a codebase where agents dumped files flat gets reshaped.
20. As a developer, I want `ARCHITECTURE.md` to hold a placement map, so that each spec's `## Placement` section draws from one big picture.
21. As a developer, I want the agent to recognise a lesson worth keeping and invoke `remember` through the bundle, so that agent memory keeps working without a separate Skill.
22. As a developer, I want the methods the commands rely on — grilling, domain modelling, codebase design, testing, bug diagnosis, code comments, clean English, architecture documentation — loaded as references, so that each command gets them without me invoking them.
23. As a developer, I want the `testing` reference to steer agents away from tautological tests, mocked internals, and tests outside the agreed seams, so that agents stop writing tests that prove nothing.
24. As a developer, I want `/seed fix` to reproduce a bug with a failing test before fixing it, so that every fix is proven.
25. As a developer, I want every session to carry the writing rules (short forms of clean English and code comments), so that repository prose and comments follow them without a Skill invocation.
26. As a developer, I want the findings rule and the tracker location in the always-on instructions, so that an agent mid-ticket knows where a finding belongs.
27. As a developer, I want the tracker commands (`start`, `close`, `new-issue`, `draft`, `validate`, `index`, `ui`, `remember`, `memory-state`) behind one entry point, so that the shell and the chat call the same command.
28. As a developer, I want the tracker UI to read and write my project's `.seed/` data, so that it never shows seedling's own tickets.
29. As a developer, I want seedling's local state in `.seed/.local/`, ignored by its own `.gitignore`, so that machine-local files never reach git and my root `.gitignore` stays mine.
30. As a developer, I want the memory log merged with `union` through a nested `.seed/.gitattributes`, so that parallel worktrees append without conflicts and my root `.gitattributes` stays mine.

### Quality gate and hooks

31. As a developer, I want my gate steps (lint, typecheck, tests) held as data in **Consumer config**, so that I configure the gate without editing code.
32. As a developer, I want seedling's own checks (ticket frontmatter, memory log) to run without appearing in my config, so that my config lists only my steps.
33. As a developer, I want new gate options to come with defaults, so that an update never forces me to edit **Consumer config**.
34. As a developer, I want `seed close` to run the gate before it commits, so that the gate holds even where hooks are unavailable or disabled.
35. As a developer, I want the **Frozen hook block** to stay identical across releases, so that adding or changing a hook never touches `.claude/settings.json`.
36. As a developer, I want every hook safe to run twice, so that a tool reading the hook block twice costs time, not correctness.
37. As a developer using Copilot, I want the same hook block to drive the guards and the Stop gate, so that I get the same protection as in Claude Code.
38. As a developer, I want the hook command to find the repository from the payload's working directory, so that it works in a worktree and without Claude-only environment variables.
39. As a developer, I want the format hook to use my project's own Prettier when present and do nothing otherwise, so that seedling never imposes a formatter.
40. As a developer, I want seedling's code files to carry an `eslint-disable` header, so that my lint step never fails on seedling's files.

### Portability

41. As a developer using Copilot in VS Code, I want `/seed <command>` to work as a slash command, so that the workflow is the same at work.
42. As a developer using Copilot, I want the generated `.github/instructions/seedling.instructions.md` to carry the always-on rules, so that Copilot follows them whenever it edits a file.
43. As a developer, I want both instruction files generated from one source, so that Claude Code and Copilot never disagree about the rules.
44. As a developer, I want the bundle to need only `node` on the machine, so that seedling runs in any repository.

### Migrating from v4

45. As a v4 consumer, I want one `migrate` command, so that I move to v5 in one step.
46. As a v4 consumer, I want `migrate` to run as a dry run by default, so that I see every change before it happens.
47. As a v4 consumer, I want `migrate` to refuse an unclean working tree, so that its changes form one reviewable diff.
48. As a v4 consumer, I want `migrate` to delete only harness files whose content still matches the v4 marker's hash (**Removed**), so that it never deletes a byte I wrote.
49. As a v4 consumer, I want harness files I edited left in place and reported (**Orphaned**), so that I can move my edits before deleting them.
50. As a v4 consumer, I want my `quality-gate-steps.mjs` converted into **Consumer config**, minus the steps that pointed at v4 seedling paths, so that my custom steps (such as typecheck) survive.
51. As a v4 consumer, I want seedling's script keys removed from `package.json` only where their values are unchanged, so that a script I edited stays.
52. As a v4 consumer, I want my devDependencies left alone, with a report of the ones seedling no longer needs, so that my lint and format tools keep working.
53. As a v4 consumer, I want v4's hook entries in `.claude/settings.json` replaced by the **Frozen hook block**, with my own entries kept, so that hooks keep working after the move.
54. As a v4 consumer, I want only seedling's tracker lines removed from `.gitignore`, so that my generic ignore rules stay.
55. As a v4 consumer, I want the bundled Skills removed (or orphaned, if edited) and the Skills that leave seedling handed over to me, so that nothing I use disappears silently.
56. As a v4 consumer, I want session and gate-cache files moved into `.seed/.local/`, so that my local state survives the move.
57. As a v4 consumer, I want the `.seedling/` marker and base store removed at the end, so that no v4 state lingers.
58. As a v4 consumer, I want running `migrate` twice to be harmless, so that an interrupted migration can be finished.

### Maintaining seedling

59. As the maintainer, I want `.claude/skills/seed/` to be both the source I edit and the artifact `sync` copies, so that seedling runs on exactly what it ships.
60. As the maintainer, I want no build step, no generated file, and no mirror, so that nothing can drift between source and artifact.
61. As the maintainer, I want the tracker UI's libraries vendored into the bundle, so that the bundle has no runtime dependency.
62. As the maintainer, I want a contract check that every router command has a reference and every internal link resolves, so that a broken bundle fails the gate.
63. As the maintainer, I want the condensed workflow tutorial in seedling's README, linked by `/seed help` at the installed tag, so that people read the tutorial matching their version.
64. As the maintainer, I want releasing to be tagging, so that a release needs no template branch and no build.
65. As the maintainer, I want the v4 distribution machinery deleted once `sync` and `migrate` work, so that the codebase stops paying for reconciliation it no longer does.
66. As the maintainer, I want `migrate` and its frozen v4 knowledge isolated in the installer, so that v6 deletes it in one move.

## Seams

1. **The installer: `sync` and `migrate` against a scratch target directory.** One call per operation, asserted on the resulting tree and the returned report. For `sync`: owned paths match the bundle minus tests, both instruction files exist, the **Frozen hook block** is present beside the consumer's own hooks, consumer paths are created once and never overwritten, and every other file is byte-for-byte unchanged. For `migrate`: the starting tree is a real v4 consumer produced by today's `apply`, not a hand-made fixture. Chosen because it is the highest point at which installation is observable; testing file-copy helpers individually would test the mechanism, not the guarantee.
2. **The bundle's command line, run as a child process.** Every tracker command, and `hook <Event>` with JSON on stdin and JSON on stdout, fed both Claude-shaped and Copilot-shaped payloads. Chosen because it is the one entry point agents, hooks, and people share; the existing tests of pure decision functions stay beneath it unchanged.
3. **The bundle contract check.** A static check over the bundle: the router's command table and the reference files match one to one, every internal link resolves, every referenced method exists, and the description names `remember`'s job. Chosen because the bundle's failure mode is a command that is present, invoked, and quietly broken — the same mode today's skills contract check exists for.

## Placement

- **Home.** The runtime lives in the **Seed bundle**'s code directory, grouped by feature: tracker, memory, gate, hooks, ui. The installer (`sync`, `migrate`) lives at seedling's repository root beside its `bin/` entry and is never copied into a project. `migrate`'s knowledge of v4 sits in one frozen data table inside the installer.
- **Import and export surface.** Agents, hooks, and people call one entry point in the bundle: `seed.mjs <command>`. `npx` reaches the installer's `bin/` entry, which exposes `sync` and `migrate`. Everything else is internal.
- **Convention it follows.** Group by feature inside the bundle, replacing today's split by location across three `lib/` directories.

## Implementation Decisions

- **Ownership rule.** Seedling writes the **Seed bundle**, `.claude/rules/seedling.md`, `.github/instructions/seedling.instructions.md`, and the **Frozen hook block**, and nothing else after first creating missing consumer paths. `.claude/settings.json` is the one **Shared file**.
- **Delivery.** `sync` runs through `npx -y github:Andi-Lo/seedling#<tag>`. Seedling's package whitelists only its `bin/` entry and the bundle. The bundle is committed in every tag, so a git install builds nothing and runs no lifecycle script.
- **Version.** The bundle carries a version file naming the tag it came from. There is no lockfile and no auto-update.
- **Wholesale replacement.** `sync` deletes the existing bundle and writes the new one, without reading or comparing what it replaces. A formatter rewrite of a bundle file is lost on the next `sync` and causes no report.
- **Test filtering.** `sync` copies the bundle without `*.test.mjs` files. Seedling's own repository keeps them beside the code.
- **Frozen hook block.** One entry per hook event seedling uses — at least `SessionStart`, `SubagentStart`, `PreToolUse`, `PostToolUse`, `Stop` — each running `node "${CLAUDE_PROJECT_DIR:-.}/.claude/skills/seed/scripts/seed.mjs" hook <Event>` with PascalCase event names. The variable fixes which bundle loads, so a `cd` can't move it and another repository's code never runs. The loaded dispatcher then takes the git root of the payload's `cwd`: a worktree of the same repository hands off to that worktree's own bundle, which matters because `$CLAUDE_PROJECT_DIR` can name the main checkout from a worktree session (harness-hardening #50). Any other directory, another repository's or none, runs the project's own hooks against the project, so no guard is skipped. `sync` identifies its own entries by that command prefix, replaces them, and keeps every other entry. Matchers move into the dispatcher, so the block carries no tool matchers that a release could need to change.
- **Hook dispatcher.** `seed.mjs hook <Event>` reads the payload, normalises Claude-shaped and Copilot-shaped fields (field casing, tool names) into one event shape, runs every seedling hook registered for that event, and writes one combined decision. The repository root comes from the payload's working directory, as the Stop gate's root resolution already does.
- **Idempotent hooks.** Every hook gives the same decision and the same side effects when run twice for the same event. The Stop gate's pass cache makes a repeated gate run nearly free.
- **Gate.** The gate runs seedling's built-in checks (ticket frontmatter, memory log) followed by the consumer's steps from **Consumer config**. `seed close` runs the same gate before committing, so the gate holds without hooks.
- **Consumer config.** A JSON file with a gate-steps list (name, command, optional skip-if-unchanged) plus the settings that today live in code (comment-ratio thresholds, setup steps). Defaults live in the bundle; a key absent from the file takes its default. `sync` creates the file once with an empty step list and never writes it again.
- **Local state.** Session bindings, the gate cache, the generated `INDEX.md`, and the UI's data file move into `.seed/.local/`, which `sync` creates with a `.gitignore` of `*`. The memory log's `merge=union` attribute moves into a nested `.seed/.gitattributes`.
- **Instruction files.** One source in the bundle generates both instruction files. The source carries a pointer to `/seed`, the tracker location, the findings rule, the pairing of Harness docs with Project docs, and short forms of the clean English and code comment rules. The Copilot file uses `applyTo: "**"`.
- **Router.** The bundle's `SKILL.md` holds the shared conventions once (tracker paths, the `Status:` vocabulary, the start/close ritual), the command table, and the routing rules. With no argument it shows the flow map from today's `ask-matt`; `help <question>` answers command-selection questions and links seedling's README at the installed tag. Its description names the model-invoked job of `remember`.
- **Commands.** `help`, `grill`, `explore`, `research`, `prototype`, `handoff`, `spec`, `tickets`, `triage`, `implement`, `fix`, `review`, `remember`, `orchestrate`, `explain`, `architecture` — one reference file each, carried over from today's Skills with cross-references rewritten to `/seed <command>`.
- **References.** `grilling`, `domain-modeling`, `codebase-design`, `testing` (today's `tdd`, without the red-green ritual), `diagnosing-bugs`, `code-comments`, `clean-english`, `document-architecture`. `implement` drops "use /tdd"; `implement`, `fix`, and `review` load `testing`; `fix` keeps reproduce-first.
- **Architecture.** `architecture` extends today's `improve-codebase-architecture` to survey placement drift — files outside their home, flat dumps, folders grown into junk drawers — beside module depth. `document-architecture` gains a section mapping each area of the code to its folder. `spec` fills `## Placement` from that map.
- **Dropped and departing Skills.** `wayfinder` is dropped. `mcp-builder`, `create-readme`, `security-audit`, `skill-reviewer-and-enhancer`, `write-a-skill`, `writing-for-agents`, `clean-code`, `grill-me`, `teach`, `to-questionnaire`, `wizard`, `pr-summary`, and `resolving-merge-conflicts` leave seedling's repository. Existing features shaped by `wayfinder` (a `map.md` and no `spec.md`) stay readable.
- **Harness docs.** The docs under `.seed/agents/docs/` move into the bundle's docs directory. Project docs stay at `docs/agents/<name>.md`; the instruction files name the pairing.
- **WORKFLOW.md.** Split by reader: a condensed tutorial (one-paragraph version, pipeline diagram, short phase descriptions, when-to-reach-for-what table) goes into seedling's README; context handling and phase boundaries go into the router; start/close details go into the tracker doc; the findings fork goes into the instruction source and the `fix` reference. The file is deleted and every reference to it is re-pointed.
- **Code moves.** The tracker, memory, gate, hook decision logic, and UI move from `scripts/lib`, `.seed/scripts`, `.claude/hooks`, and `.seed/ui` into the bundle unbundled. Code that resolves the repository root from its own file location switches to resolving it from the working directory, as most tracker code already does.
- **Lint and format.** Every bundle code file starts with an `eslint-disable` header in place of today's Ownership header. Seedling's own lint runs over the bundle with seedling's own rules.
- **`migrate`.** Dry run by default; `--write` applies. Refuses an unclean working tree. Reads the v4 marker under `.seedling/`. Deletes harness files whose content matches their marker hash and reports edited ones as **Orphaned**. Imports `quality-gate-steps.mjs`, drops steps that call v4 seedling paths, writes the rest to **Consumer config**, then deletes the file. Removes seedling's `package.json` script keys only where the value equals what v4 wrote. Leaves devDependencies and reports those seedling no longer needs. Replaces v4 hook entries with the **Frozen hook block**. Removes seedling's tracker lines from `.gitignore`. Removes bundled Skills that match their hash, orphans edited ones, and reports departing Skills as handed over. Moves local state into `.seed/.local/`. Runs `sync` for the tag it ships with. Deletes `.seedling/` last. Running it twice is harmless.
- **Release.** A release is a tag on a commit whose bundle is current. The `template` branch and `release:template-branch` retire.
- **Retirement.** Once `sync` and `migrate` pass their tests, the v4 distribution machinery is deleted: the dist build and apply, the manifest and its ownership classes, the base store, conflict handling, collision detection, `backfill-base`, the force and interactive resolvers, `migrate-claude-md`, Ownership headers with their parity tests, the skills mirror with its generator and test, and the `skills/` directory.

## Testing Decisions

- A good test drives one of the three seams and asserts on what a consumer or agent observes: the files in a repository after `sync` or `migrate`, the report lines, the JSON a hook prints, the exit code and output of a tracker command. Tests never reach into a module's internals or assert on the order of internal calls. Expected values come from an independent source — a literal, a fixture tree, a recorded payload — never recomputed the way the code computes them.
- **Installer tests** build scratch target directories: empty, an existing Node project, a project without `package.json`, a project with its own Skills and hooks, and a project already on v5. `migrate` tests produce their v4 starting tree by running today's `apply` into a scratch directory before that code retires; the resulting tree is kept as a fixture once `apply` is deleted. Prior art: `dist-apply.test.mjs`, `backfill-base.test.mjs`, `consumer-test-suite.test.mjs`.
- **Command-line tests** spawn `seed.mjs` in a scratch git repository. Hook tests pipe recorded payloads — Claude-shaped and Copilot-shaped — for each event and assert on the decision JSON, including a repeated run producing the same decision. Prior art: the tests under `.seed/scripts/lib` and `.claude/hooks/lib`, `session-start.test.mjs` for worktree shapes, and the Stop gate's cache tests.
- **Contract tests** run the bundle check against the real bundle and against small broken bundles (a missing reference, a dead link). Prior art: `skills-contract.test.mjs`, `harness-doc-links.test.mjs`.
- The existing unit tests of decision functions move with their code and keep passing unchanged; they sit beneath the command-line seam.
- The Stop gate keeps running seedling's own suite over its repository, bundle included.

## Out of Scope

- Shipping seedling as a Claude Code plugin or agent plugin — parked as draft 03, for after v5.
- A pi adapter or any agent tool beyond Claude Code and GitHub Copilot.
- A Node starter kit to replace the `template` branch.
- Verifying Copilot behaviour that needs a real VS Code session — whether PostToolUse reports Claude-style tool names and whether the Local harness needs `chat.useClaudeHooks`. A spike answers these; this spec's tests cover the payload shapes the docs describe.
- Changing the tracker's data model, ticket format, or memory log schema.
- Untangling harness terminology from the consumer's `CONTEXT.md` (draft 01), though the bundle's docs directory is a natural home for a harness glossary.
- Publishing to the npm registry.

## Further Notes

This spec supersedes the `harness-node-modules` feature, whose approach — running harness code out of `node_modules/seedling` — [ADR 0010](../../../docs/adr/0010-seedling-writes-only-paths-it-owns.md) rejects. Its three tickets close as `wontfix`, and draft 02, which that feature absorbed, is deleted.

The riskiest assumption is Copilot reading the same Skill, instruction file, and hook block the way the documentation describes. A throwaway spike in a scratch repository, run in Claude Code and VS Code Copilot, including from a worktree, would confirm it before the hook dispatcher's tickets start. The spike should also check whether a consumer's Prettier rewrites files under `.claude/`.

Retirement of the v4 machinery comes last in the ticket order, and the `migrate` tests capture their v4 fixture before it goes.
