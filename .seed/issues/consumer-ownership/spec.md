---
State: effort
---

## Problem Statement

A consumer project can no longer tell what it is free to change and what must stay seedling's. Apply-ownership gave every shipped path an **Ownership class**, but the class lives in a manifest the consumer never opens, and nothing at the point of editing carries it. The result is agents guessing in both directions, and the guesses are recorded:

- In `drafty`, one batch edited three `harness`-class files as if they were its own — an ownership-table row in `docs/agents/writing.md`, an acceptance-criteria bullet in `docs/agents/issue-tracker.md`, and a Chromium install step in `scripts/lib/setup.mjs`. The next apply returns `overwrote` on all three and the Chromium step silently stops running. `writing.md` literally invites the first edit ("a consumer project extends this table"), so the doc and the apply policy contradict each other.
- In the same project, twice, an agent followed `writing.md`'s manifest-registration rule and edited its copy of `scripts/lib/dist-manifest.mjs` — seedling's own build manifest, present in the tree only as an import dependency, checked by no consumer-side gate, overwritten on every bump (dist-distribution ticket 14).
- The opposite failure is just as common: the maintainer's own expectation was that a typecheck step added to `quality-gate-steps.mjs` would be reverted on apply. It would not — the file is `config`-class — but its header reads in seedling's voice about seedling's template, so a consumer avoids a file it owns.

Underneath all of it: `docs/` is mixed-ownership (`docs/WORKFLOW.md` is seedling's, `docs/adr/0003.md` is the consumer's), harness scripts with a natural extension point have no consumer-owned seam, and no shipped file says whose it is. Apply-ownership settled who owns each file and harness-node-modules settles where harness code runs from; neither settled where a consumer puts its own additions to a harness-owned surface.

## Solution

Ownership becomes legible at the point of editing, by path for docs and by header for code, and every harness surface a consumer legitimately extends gets a consumer-owned seam — the decisions recorded in ADR 0009.

Seedling stops writing under `docs/` beyond `.gitkeep` stubs. Every **Harness doc** moves to `.seed/agents/docs/<name>.md`; the consumer's additions to that topic live at the mirrored **Project doc** path `docs/agents/<name>.md`, optional and never shipped. `.claude/rules/seedling.md` names the pairing once, generically, and stays the only router — a Harness doc never points at a consumer file.

Every shipped code file opens with an **Ownership header** stating its class in the consumer's terms and, for a `harness` file, where a project change belongs instead. A parity test keeps header and manifest class in step.

`setup` gains the seam the quality gate already has: a `config`-class `SETUP_STEPS` module at the consumer's root, run after seedling's own install steps, so a project-specific step has a home that survives every apply and survives harness-node-modules relocating `setup.mjs` out of the tree.

Apply learns to retire a harness path it no longer ships: **Removed** when the consumer's copy still matches the marker hash (deleted — the only bytes apply ever deletes are bytes it wrote), **Orphaned** when it differs (never deleted; the report line names where the edit belongs). That is the migration for existing consumers and the mechanism harness-node-modules needs next.

## User Stories

1. As a consumer agent editing a document, I want the path alone to tell me whether seedling owns it, so that I never extend a file the next apply reverts.
2. As a consumer agent, I want `docs/` to be entirely mine, so that I can add, edit, and reorganise anything under it without consulting a manifest.
3. As a consumer agent with a project convention about the issue tracker, I want a fixed place to write it (`docs/agents/issue-tracker.md`), so that I know where it goes without asking and the next session knows where to look.
4. As a consumer agent starting a session, I want the rules file to name both the Harness doc and the optional Project doc for each topic, so that I read the project's additions when they exist and lose nothing when they don't.
5. As a consumer agent reading a Harness doc, I want it to contain no rule that only applies inside seedling's own repository, so that I am never told to register a file in a manifest I don't own.
6. As a consumer bumping seedling, I want a Harness doc that seedling no longer ships and that I never touched to be deleted and reported `removed`, so that no stale copy lingers at the old path.
7. As a consumer bumping seedling, I want a Harness doc I did edit at its old path to be left in place and reported `orphaned` with the mirrored Project doc path in the message, so that I move my edit deliberately instead of losing it.
8. As a consumer, I want `config`- and `merge`-class files that leave the manifest to be left alone silently, so that apply never touches a file that is mine.
9. As a consumer agent opening any shipped code file, I want its first line to say whether it is mine, seedling's, or shared, so that I stop guessing.
10. As a consumer agent opening a `harness`-class code file, I want the header to name where a project change belongs, so that the right move is in front of me at the moment I would otherwise edit the wrong file.
11. As a consumer agent opening `quality-gate-steps.mjs`, I want its header to tell me it is mine and to add a typecheck step here, so that I do not avoid a file I own.
12. As a consumer with a project-specific setup step (a browser install, a database seed), I want a `config`-class `SETUP_STEPS` module that `npm run setup` runs after seedling's own steps, so that the step survives every apply.
13. As a consumer, I want that module created once on first apply and never rewritten, so that my steps are never reverted.
14. As a consumer, I want seedling's own setup steps to keep running unchanged before mine, so that adding a step never replaces the environment check.
15. As a consumer whose `SETUP_STEPS` module is missing (a legacy tree) or malformed, I want `setup` to say so and still run seedling's steps, so that a broken seam degrades loudly rather than silently.
16. As a consumer, I want `docs/explainers/` and `docs/adr/` to exist from the first apply, so that the shelves are there when I write my first entry.
17. As a consumer using `/explain`, I want the explainer convention to be a Harness doc the Skill points at, so that the convention survives and my shelf stays mine.
18. As a consumer running any shipped Skill, I want every link in it to resolve to a path that exists in my tree, so that no Skill points at the old `docs/agents/` location.
19. As a consumer, I want the manifest-registration rule to be absent from every shipped surface, so that no agent in my project is ever pointed at seedling's build manifest.
20. As a consumer, I want the report vocabulary for retirement (`removed`, `orphaned`) to be one line per file in the same fixed shape as every other outcome, so that a Skill can act on it without parsing prose.
21. As a consumer running `--dry-run`, I want `removed` and `orphaned` listed with what would happen, so that I can see retirement debt before committing to it.
22. As a consumer, I want `--force <path>` on an `orphaned` file to delete it, so that a file whose edit I have already moved is one command away from gone.
23. As a consumer with the broken-import guard, I want an `orphaned` file that something still imports to be treated as stale the way `conflict` and `collision` are, so that retirement never ships a dangling import with a green report.
24. As a seedling maintainer, I want a parity test that fails when any `copy`-tier code file's header disagrees with its manifest class, so that a file cannot ship saying it is the consumer's when apply will overwrite it.
25. As a seedling maintainer, I want the header strings defined once beside the class definitions, so that the test, the authors, and any future stamping read one source.
26. As a seedling maintainer, I want `.seed/agents/docs/` monitored by the coverage test and `docs/agents/` no longer monitored, so that a new Harness doc cannot ship unregistered and a consumer-only directory is not policed.
27. As a seedling maintainer, I want the manifest-registration rule stated where the manifest is and enforced by the existing parity test against that statement, so that the rule keeps its text-first guarantee (ADR 0007) without living in a shipped doc.
28. As a seedling maintainer, I want the Skills contract's harness-coupling heuristic to recognise `.seed/agents/docs/` as a coupling marker, so that a doc-coupled Skill still counts as harness-coupled after the move.
29. As a seedling maintainer, I want seedling's own checkout to carry the same layout it ships — Harness docs under `.seed/agents/docs/`, `docs/` for its own ADRs and explainers — so that dogfooding catches a broken pointer before a consumer does.
30. As a seedling maintainer, I want every internal reference to a moved doc (Skills, rules file, `WORKFLOW.md`, the tracker scripts' messages, hook messages, ADRs, README) to move in the same change, so that no surface points at a path that no longer exists.
31. As a seedling maintainer, I want `removed`/`orphaned` to be the general mechanism for retiring any `harness` path, so that harness-node-modules can drop its hundred code paths through the same outcome rather than a second migration.
32. As a seedling maintainer, I want a dry run against the real consumers before release, so that the retirement outcomes are verified against `velato`'s and `drafty`'s actual marker state, not only fixtures.
33. As a consumer working in a hook-less project, I want every rule in this spec to be carried by text — the rules file, the headers, the Harness docs — so that nothing here depends on a gate running (ADR 0007).

## Seams

Four existing seams, no new ones. The ideal is one; these four already exist and each owns one of the behaviours, so adding a fifth to unify them would be the new seam.

- **Apply** (`planApply` / `applyDist`). `removed` and `orphaned` are two more classifier outcomes on a plan that already carries seven. Tested exactly as those are: a temp-dir target, a marker in a given state, assert the plan and the tree afterwards. Chosen over a separate `migrate` command because the outcome generalises to every future harness-path retirement and a command would solve nine files once.
- **Build / manifest** (`planBuild` / `buildDist`, the coverage and parity tests). The moved paths, the stubs, `MONITORED_DIRECTORIES`, and the ownership-header parity test all read the manifest the way `manifest-coverage` and `manifest-doc-parity` already do. Chosen over a build-time header stamp: the header is text the author writes and the reader reads in the source, per ADR 0007, and seedling's own checkout must carry it too.
- **Setup** (`installSteps` / `runSteps`). Consumer steps are appended to the list `installSteps` produces; the runner is untouched. Chosen over `package.json` script chaining, which is `package`-class and re-merged on every apply.
- **Skills contract**. Already validates every markdown link in a shipped Skill against a real path, so the pointer pass gets a red test for free on any link that isn't moved. Its coupling heuristic moves with the docs.

## Placement

- **Home.** No new module. Four existing ones extend: the apply module (outcomes), the manifest module (paths, header strings per class), the setup library (steps), the Skills contract (coupling path). One new test file for header parity, beside the other parity tests.
- **Import and export surface.** One new export beside `ownershipClass`: the header string for a class, so the parity test, file authors, and any future stamp read one set of strings. Everything else is internal to the module it already lives in.
- **Convention it follows.** By kind — library modules under the scripts library and the hooks library, tests beside the module they test, parity tests named for what they hold in step.

## Implementation Decisions

**Every Harness doc moves; `docs/` becomes the consumer's.** The eight agent docs, `WORKFLOW.md`, and the explainer convention doc ship at `.seed/agents/docs/<name>.md` with the same filenames. `docs/adr/.gitkeep` stays and `docs/explainers/.gitkeep` joins it, both `stub`-tier and therefore `config`-class. `docs/agents/` and `docs/explainers/` leave `MONITORED_DIRECTORIES`; `.seed/agents/docs/` joins it. Seedling's own checkout adopts the same layout, so the mirror and the real-tree apply test exercise it.

**The rules file is the only router.** `.claude/rules/seedling.md` states the pairing once — Harness docs under `.seed/agents/docs/`, project additions at the same filename under `docs/agents/`, read when present — and its per-topic pointers move to the new paths. No Harness doc references a consumer path. The ownership table in `writing.md` gains a class column and drops the sentence inviting the consumer to extend it in place; the invitation becomes "extend it in your Project doc".

**The manifest-registration rule leaves the shipped surface.** It is stated at the manifest, in seedling-only text, and `manifest-doc-parity` asserts against that statement instead of `writing.md`. `quality-gate-hooks.md` loses the paragraph that restates it and the stale pointer into the rules file.

**Ownership headers are fixed strings per class.** One string each for `config`, `harness`, `merge`, defined beside the class definitions; the `harness` string carries a short "project changes go to" clause the author fills per file (the config-class seam, or the mirrored Project doc). Every `copy`-tier `.mjs`/`.js` file opens with its class's header. `quality-gate-steps.mjs`'s header is rewritten in the consumer's voice. Docs carry no header — the path is the signal.

**`SETUP_STEPS` is the `GATE_STEPS` pattern.** A `config`-class module at the consumer's root exports an ordered list, empty by default, with a header saying it is theirs. `setup` imports it dynamically from the consumer's repo root (resolved from the working directory, the way the tracker scripts already resolve theirs, not from the script's own location) and appends it to seedling's steps. Missing or malformed module: one line to stderr naming the path, seedling's steps still run, non-zero exit. This is the same dynamic-import move harness-node-modules prescribes for `GATE_STEPS`, done here first.

**Retirement is an apply outcome.** For each path in the marker but not in the incoming manifest whose recorded class is `harness`: content hash equals marker hash → delete, `removed`, marker entry dropped; differs → leave, `orphaned`, message names the mirrored Project doc path for a doc or the config seam for a script; missing from the tree → marker entry dropped silently. Paths whose recorded class is `config` or `merge` are never touched and never reported. The marker's own recorded class wins when present; the manifest also carries a `retired` map (path → the class it shipped under) for retirement to fall back on when a marker predates the marker's `classes` map, so a path retired before that map existed doesn't read back "unknown" and get left alone forever. `--force <path>` on an orphaned path is a direct `forcePaths` deletion list beside the existing resolver, not a resolver outcome — retirement has no incoming content for a resolver to send anywhere. `--dry-run` lists both. The broken-import guard treats `orphaned` as a stale source. This narrows apply-ownership's "migrations are consumer-run" rule by exactly one case, recorded in ADR 0009.

**The pointer pass is one change with the move.** Every reference to a moved path — Skills, rules file, `WORKFLOW.md`, tracker and hook messages, ADRs, README, the Skills contract's coupling heuristic — changes in the same commit as the files, so no intermediate state has a dangling pointer.

**Domain terms** are already in the glossary: **Harness doc**, **Project doc**, **Ownership header**, **Removed**, **Orphaned**.

## Testing Decisions

A good test states what a consumer sees — a file present or absent after apply, a line in the plan, a header string at the top of a file, a step in the run order — never which branch of the classifier produced it.

- **Apply**: one test per starting state for a retired `harness` path (matches marker → removed; differs → orphaned with the mirrored path in the message; absent → silent), retired `config`/`merge` paths untouched and unreported, `--force <path>` on an orphaned file, `--dry-run` listing, the broken-import guard on an orphaned source. Prior art: the existing apply suite's temp-dir fixtures and per-outcome tests.
- **Build / manifest**: every `copy`-tier code file carries its class's header (parity, fails naming the file and the expected class); `.seed/agents/docs/` is monitored and `docs/agents/` is not; both `.gitkeep` stubs ship `config`-class; the real build ships no file under `docs/` but the stubs. Prior art: `manifest-coverage`, `manifest-doc-parity`, the "real build ships / never ships X" tests.
- **Setup**: consumer steps run after seedling's, in order; a missing module reports and still runs seedling's steps. Prior art: the existing runner tests with an injected spawn.
- **Skills contract**: the contract passes with every link moved — the existing test is the check; the coupling heuristic recognises the new path.
- **End to end**: a dry run against `velato` and `drafty` before release, the way apply-ownership ticket 12 did — the retirement outcomes against real marker state are the thing fixtures cannot prove.
- **Not tested**: the exact wording of header strings beyond presence and class match; the CLI's printing of the two new lines beyond the existing report-shape test.

## Out of Scope

- Relocating harness _code_ out of the consumer's tree — harness-node-modules, which this Effort precedes and equips.
- Cutting `dist-manifest.mjs` from consumer trees (ticket 14's second question) — falls out of harness-node-modules relocating `check-skills-contract.mjs`; not decided here.
- A generic "every harness script gets a steps file" mechanism — two instances of one pattern, not a framework.
- Stamping headers at build time, or any header on docs.
- Where `.seedling-version` and the base store live — harness-hardening 39.
- `seedling adopt` (turning a consumer's local edit into an upstream patch).
- Any change to the tracker's data or the memory log.

## Further Notes

- Order that pays off soonest: retirement outcomes first (everything else creates orphans without them), then the doc move with the pointer pass and the stubs, then the rules-file routing and the `writing.md` rewrite, then `SETUP_STEPS`, then headers and the parity test. The consumer dry run last.
- Ticket 14 closes as a consequence of the doc move: the manifest rule leaves the shipped surface and the stale cross-reference is rewritten with the file. It should be closed by the ticket that moves the docs, referencing it, not patched separately.
- ADR 0001's "apply copies `dist/` files in" clause is unaffected; ADR 0009 records the narrowing of apply-ownership's migration rule. harness-node-modules should re-read its "removal of copied paths" gap against `removed`/`orphaned` before its own grill.
