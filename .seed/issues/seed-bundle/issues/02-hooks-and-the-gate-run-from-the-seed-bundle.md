---
Title: Hooks and the gate run from the Seed bundle
Status: ready-for-agent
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

- [ ] Seedling's `.claude/settings.json` holds one entry per event, each calling `seed.mjs hook <Event>`, and nothing else from seedling.
- [ ] Command-line tests pipe recorded Claude payloads for each event and assert on the decision JSON, including identical decisions on a repeated run.
- [ ] The `.env` edit block, ticket-creation guard, unbounded-find guard, Bash noise trim, comment-ratio gate, format hook, `INDEX.md` regeneration, session-start check, and Stop gate all fire through the dispatcher.
- [ ] The Stop gate runs the built-in checks, then the steps from `.seed/config.json`; a key missing from that file takes its bundle default.
- [ ] `seed close` refuses to commit when the gate fails.
- [ ] No hook code remains in `.claude/hooks/`, and no gate configuration remains as code.
- [ ] The v4 manifest and its coverage tests stay green: paths this ticket moves leave the manifest, which #07 deletes.
- [ ] `npm run lint` and `npm run test:scripts` pass.
