---
Title: Document the pi host
Status: done
Blocked by: 02
---

## What to build

The documents describe the pi host as it shipped in tickets 01 and 02. This ticket is the one place that writes the domain and documentation changes (stories 32, 33, 42, 44, 45); no other ticket in the Feature edits these files.

It adds **Host** (an agent harness that runs the workflow: Claude Code or pi) and **Host shim** to `CONTEXT.md`, with their relationship to the **Frozen hook block**. It corrects ADR 0010 in place: the "Port the harness to pi — rejected" line and the deferred-plugin line no longer mislead, and the amendment states the rule that a host without hooks is enforced by the rules text and the scripts, with no hook check duplicated in `start` or `close`. It rewords ARCHITECTURE.md's non-goal "Shipping as a Claude Code or agent plugin" and its host mentions, adds the pi section to the README, and adds the manual smoke run in a real pi session to the release checklist.

Describe the current state, never the change (the repository's writing rule). Where ticket 02's `## Built` records that a pi assumption failed and a fallback shipped, document the fallback.

## Acceptance criteria

- [x] `CONTEXT.md` defines **Host** and **Host shim** in the glossary format, with their relationships, and every other document uses the terms the same way.
- [x] ADR 0010 no longer says the pi port is rejected or the plugin is deferred without context, and it states the hostless-enforcement rule.
- [x] ARCHITECTURE.md's goals, non-goals and system context describe the hosts that ship, and its non-goal about plugins is true.
- [x] The README has a pi section covering `sync --pi`, the `.pi/` files, `/seed` and `/skill:seed`, and the no-subagent behaviour.
- [x] The release checklist includes the manual smoke run in a real pi session, because pi's API can change.
- [x] `npm run lint` and `npm run test:scripts` pass.

## Built

- `CONTEXT.md` defines Host and Host shim in the glossary's term/definition/Avoid format and records their relationships to Sync, the Seed bundle, and the Frozen hook block. The Seed bundle has one source and host-specific installed copies.
- `docs/adr/0010-seedling-writes-only-paths-it-owns.md` documents committed-file pi support in its options and a dated Host amendment. The amendment names the owned paths, project-trust boundary, shared tracker data, session identity, and the rules-and-scripts enforcement on Hosts without hooks. It keeps checks in the existing dispatcher and requires no third-party pi package.
- `ARCHITECTURE.md` covers the three Hosts in its context, diagrams, goals, and component view. Its conventions place the adapter in `scripts/pi/` and distinguish consumer-root discovery from bundle-relative resources. The plugin non-goal excludes a separate installation channel, not the committed shim.
- `README.md` documents host selection, pi-owned paths, trust and reload, both command spellings, router-derived completions, model selection, the continuation cap, shared data, and inline fallback. Its Releasing section holds the manual real-pi smoke checklist, including interactive discovery, both spellings, print/JSON execution, guards, identity, and the gate cap.
- Placement: the existing glossary, ADR, overview, and README hold their own subjects; the release checklist stays in the README's existing Releasing section. No new file, runtime entry point, seam, dependency, or Issue is added. The docs describe #04's native interactive command and headless alias rather than #02's superseded discovery limitation; the closed ledgers stay unchanged.
- Verification: the full suite reports 937 passed, 1 existing skip, and no failures across 938 tests. Lint passes with no errors; the installed pi copy produces 65 unused-disable warnings. Prettier and `git diff --check` pass. The user confirmed discovery works in a fresh pi terminal; the earlier real-pi smoke evidence remains in #02 and #04. The whole-Batch Astra review follows this committed Issue.
