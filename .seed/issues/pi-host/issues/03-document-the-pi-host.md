---
Title: Document the pi host
Status: ready-for-agent
Blocked by: 02
---

## What to build

The documents describe the pi host as it shipped in tickets 01 and 02. This ticket is the one place that writes the domain and documentation changes (stories 32, 33, 42, 44, 45); no other ticket in the Feature edits these files.

It adds **Host** (an agent harness that runs the workflow: Claude Code or pi) and **Host shim** to `CONTEXT.md`, with their relationship to the **Frozen hook block**. It corrects ADR 0010 in place: the "Port the harness to pi — rejected" line and the deferred-plugin line no longer mislead, and the amendment states the rule that a host without hooks is enforced by the rules text and the scripts, with no hook check duplicated in `start` or `close`. It rewords ARCHITECTURE.md's non-goal "Shipping as a Claude Code or agent plugin" and its host mentions, adds the pi section to the README, and adds the manual smoke run in a real pi session to the release checklist.

Describe the current state, never the change (the repository's writing rule). Where ticket 02's `## Built` records that a pi assumption failed and a fallback shipped, document the fallback.

## Acceptance criteria

- [ ] `CONTEXT.md` defines **Host** and **Host shim** in the glossary format, with their relationships, and every other document uses the terms the same way.
- [ ] ADR 0010 no longer says the pi port is rejected or the plugin is deferred without context, and it states the hostless-enforcement rule.
- [ ] ARCHITECTURE.md's goals, non-goals and system context describe the hosts that ship, and its non-goal about plugins is true.
- [ ] The README has a pi section covering `sync --pi`, the `.pi/` files, `/seed` and `/skill:seed`, and the no-subagent behaviour.
- [ ] The release checklist includes the manual smoke run in a real pi session, because pi's API can change.
- [ ] `npm run lint` and `npm run test:scripts` pass.
