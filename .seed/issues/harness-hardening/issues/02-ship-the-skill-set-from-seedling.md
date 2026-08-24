---
Title: Ship the skill set from seedling
Status: done
Blocked by: none
---

## What to build

The Skills that drive this repo's workflow live outside it, so they can't be versioned, tested, or released alongside the tooling they depend on. After this ticket a consumer running the apply flow receives the Skill set as part of the harness, updated by the same checksum-aware mechanism as every other seedling-owned file.

Two pieces:

**A directory tier in the dist manifest.** The manifest currently hand-lists every shipped path, and its own header warns that a forgotten entry silently doesn't ship. The Skill set is 32 directories and roughly 91 files, a third of them nested below the top level (bundled references, format templates, agent definitions). Hand-listing them would nearly triple the manifest and make the likeliest failure "a Skill ships whose instructions link to a file that didn't come with it" — present, invoked, quietly broken. A directory entry ships a whole tree as one line. Scope the new tier to the Skill directory only; every other tier stays explicit, since the manifest's virtue is that shipping is a deliberate act. Close the omission footgun for the flat tier at the same time with a coverage test asserting every file under the tool/script/doc directories is either listed or explicitly excluded.

**The Skill set itself.** Move it in, carrying the upstream MIT notice — most of the set derives from a third-party MIT-licensed collection whose stated intent is that copies are edited by whoever adopts them, which is exactly what the following ticket does. Two adjustments to the set as it stands in velato: drop the upstream setup Skill, whose whole job is interviewing the user and then writing the `docs/agents/` contract files seedling now ships directly, and add the three Skills that the router Skill references but nobody vendors, so no shipped Skill points at one that's absent.

Record the decision as an ADR — it's hard to reverse (a fork that diverges file by file), surprising without context (a harness repo containing Skills that exist upstream under someone else's name), and the alternative was real. `spec.md`'s Background has the reasoning.

Retire the symlink-based skill sync in the same move. It can't serve cloud or ephemeral sessions, which is why consumers wrote their own vendoring in the first place. Keep the script somewhere findable rather than deleting it, with a header saying what it did and why it was retired.

## Acceptance criteria

- [x] The dist manifest supports a directory entry that ships an entire tree, scoped to the Skill directory; all other tiers remain explicit file lists
- [x] A test fails the build when a file under the tooling/script/doc directories is neither listed in the flat tier nor explicitly excluded
- [x] The 32-Skill set lives in this repo and ships through the apply flow into a consumer's Skill directory
- [x] The set excludes the upstream setup Skill and includes the three Skills the router Skill references, so no shipped Skill references an absent one
- [x] The upstream MIT notice ships with the set
- [x] An ADR records that seedling owns Skill content, naming the rejected alternative and why
- [x] The symlink-based skill sync is retired to an archived location with an explanatory header, and no longer offered as a consumer script
- [x] `npm run format` and `npm run lint` pass, and the manifest changes are covered by tests

## Comments

While building the manifest-coverage test for this ticket, found three unwired hook files (`.claude/hooks/run-quality-gate.mjs`, `.claude/hooks/lib/quality-gate-runner.mjs`, `.claude/hooks/lib/quality-gate-steps.mjs`) from an unrelated prior commit (9b91489). Investigated at the user's request:

- `GATE_STEPS` listed `npm --prefix packages/bikepacking-mcp`/`packages/web` steps that don't exist in this repo — copied from a consumer project without adapting.
- Found a live bug: `report-gate-failure.mjs`'s CLI wrapper still called `buildGateFailureDecision` with one argument after its signature grew to two, so any real Stop-gate failure produced a garbled reason (`"...failed:\nundefined"`) — already shipping to consumers via the manifest.

Fixed in a separate commit (ac8b3ad): rewrote `GATE_STEPS` to this repo's actual three steps, wired `run-quality-gate.mjs` into `settings.json`'s `Stop` hook in place of the old shell one-liner, fixed the CLI wrapper's argument, and shipped the three previously-excluded files through the manifest.
