---
Title: Hooks and the gate run from the Seed bundle
Status: done
Blocked by: #01
---

## What to build

Every hook runs through `seed.mjs hook <Event>`, and seedling's own `.claude/settings.json` carries
only the **Frozen hook block**: one entry per event (`SessionStart`, `SubagentStart`,
`PreToolUse`, `PostToolUse`, `Stop`), each calling the bundle's entry point, with no tool
matchers. The dispatcher reads the payload, applies each hook's matching internally, runs every
seedling hook registered for the event, and writes one combined decision. It finds the repository
from the payload's working directory. Every hook gives the same decision and side effects when run
twice for the same event. The format hook uses the project's own Prettier when present and does
nothing otherwise.

The gate moves with the hooks and reads **Consumer config** (`.seed/config.json`): seedling's
built-in checks (ticket frontmatter, memory log) run first, then the consumer's own steps. The
settings that live in code today — gate steps, comment-ratio thresholds, setup steps, and the
structural check's limits ([ADR 0012](../../../../docs/adr/0012-work-and-review-per-batch-not-per-ticket.md)) — become keys
in that file, with defaults in the bundle for every key the file omits. `seed close` runs the same
gate before it commits. Seedling's own gate configuration converts to its Consumer config in this
change.

## Divergence from the spec

The spec's hook dispatcher normalises Claude-shaped and Copilot-shaped payloads, and its tests feed
both. GitHub Copilot is out of scope for this effort (decided 2026-10-27, after the spec was
written): this ticket handles Claude-shaped payloads only. The Frozen hook block keeps its
PascalCase event names, so Copilot support can follow without changing the block.

## Acceptance criteria

- [x] Seedling's `.claude/settings.json` holds one entry per event, each calling `seed.mjs hook <Event>`, and nothing else from seedling.
- [x] Command-line tests pipe recorded Claude payloads for each event and assert on the decision JSON, including identical decisions on a repeated run.
- [x] The `.env` edit block, ticket-creation guard, unbounded-find guard, Bash noise trim, comment-ratio gate, format hook, `INDEX.md` regeneration, session-start check, and Stop gate all fire through the dispatcher.
- [x] The Stop gate runs the built-in checks, then the steps from `.seed/config.json`; a key missing from that file takes its bundle default.
- [x] `seed close` refuses to commit when the gate fails.
- [x] No hook code remains in `.claude/hooks/`, and no gate configuration remains as code.
- [x] The v4 manifest and its coverage tests stay green: paths this ticket moves leave the manifest, which #07 deletes.
- [x] `npm run lint` and `npm run test:scripts` pass.

## Built

- `.claude/settings.json` holds only the Frozen hook block: one entry per event, each `node .claude/skills/seed/scripts/seed.mjs hook <Event>`, in the spec's exact form with no matchers. SessionStart and SubagentStart keep 600 s for an in-place install, and Stop gets 300 s.
- `scripts/hooks/`:
  - `hook.mjs` is the `seed.mjs hook` command.
  - `dispatch.mjs` builds one event from the payload (root from `cwd` via `git rev-parse`), runs the matching hooks, and merges their outputs. A deny or block wins, text fields join, and a throwing hook contributes nothing.
  - `registry.mjs` lists every seedling hook with its event and tool pattern.
  - Decision functions sit by concern in `guards/`, `bash/`, `edits/` and `session/`. Renamed after their concern: `seed-new-issue-context` → `bash/new-issue-context.mjs`; `report-gate-failure` → `gate/stop/failure-report.mjs`.
- `scripts/gate/`:
  - `config.mjs` reads Consumer config and merges each section one level deep over the bundle's defaults: `gate.steps`, `commentRatio`, `setup.steps`, `structure`.
  - `run-gate.mjs` runs the built-in `validate` and `validate-memory`, then `gate.steps`.
  - `stop/` holds the runner, the decision and the failure report. `steps/` holds the executor and the pass cache. `structure/` holds the structural check, which now reads `structure` from the config.
- `seed close` runs `runGate` after the ticket check and before it commits. A failing step restores the original `Status:` and refuses the close.
- Seedling's own `.seed/config.json` carries `lint`, `skills contract` and `test:scripts` (skip-if-unchanged), plus the `eslint.config.js` comment-ratio exemption.
- `npm run setup` reads `setup.steps` from the same file. `scripts/setup-steps.mjs`, `quality-gate-steps.mjs`, `comment-ratio-config.mjs` and `structure-config.mjs` are deleted, so no gate setting remains as code.
- The format hook resolves Prettier and ESLint from the project root (`createRequire(<root>/package.json)`) and does nothing when they are absent. The session-start dependency probe runs only in a project whose `package.json` declares Prettier, so a project without one gets no false "dependencies are not installed".
- Idempotence decision: the Stop hook used to nudge an unbound session once and record that it had. That made a repeated Stop event differ from the first, so the unbound nudge is dropped. The open-ticket reminder stays, and it is idempotent.
- The hook-side duplicates (`paths.mjs`, `foreign-claim.mjs`, `session-store.mjs`) are gone because the bundle imports the tracker directly. `tracker.mjs` now exports `normalizeSlashes`. `foreign-claim-parity` and `session-store-parity` are deleted. `ticket-path-parity` keeps its real-ticket check and the skills-contract status pin. `quality-gate-docs-parity` reads the steps from the config.
- `hooks/dispatch.test.mjs` pipes recorded Claude payloads for all five events through `seed.mjs hook`, running each twice and asserting identical decisions. It covers every hook in the registry, the config override and default, and the Stop block on a consumer step after the built-ins. The old wrapper tests (format, post-merge regen, Status check, session reminder) now run through the dispatcher.
- Manifest: the 35 `.claude/hooks/` paths and `scripts/setup-steps.mjs` join `RETIRED`, and `.claude/hooks` leaves `MONITORED_DIRECTORIES`.
- `.seed/agents/docs/quality-gate-hooks.md` is rewritten around the dispatcher and the config keys, and `.claude/rules/seedling.md`'s gate section is updated to match. The Transition note drops `.claude/hooks/` and the structure-config line.
