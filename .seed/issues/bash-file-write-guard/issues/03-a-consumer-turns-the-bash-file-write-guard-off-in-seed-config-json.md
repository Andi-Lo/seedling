---
Title: A consumer turns the Bash file-write guard off in .seed/config.json
Status: ready-for-agent
Blocked by: 01
---

## What to build

The spec's off switch (user stories 27–31, and the off-switch half of 35; Implementation Decisions "The registry entry", "Consumer config", "The hooks doc"): a committed `"guards": { "bashFileWrite": false }` silences the guard, and nothing else does.

What the spec does not say:

- **Independent of 02.** The switch gates the registry entry, so it silences every form whichever ticket added it; 02 and 03 can close in either order.

## Acceptance criteria

- [ ] The consumer config defaults gain a `guards` section, `{ bashFileWrite: true }`, merged one level deep like the other sections.
- [ ] The registry entry "reads `readConsumerConfig(root).guards.bashFileWrite` and returns nothing when that is `false`; any other value, or no `guards` section, keeps the guard on."
- [ ] A `dispatch('PreToolUse', ...)` test with `"guards": { "bashFileWrite": false }` in a temporary `.seed/config.json` lets a heredoc into a file through, and one with no config file denies it.
- [ ] No env var and no per-command marker bypasses the guard, and the deny reason still never names the switch.
- [ ] The quality-gate hooks doc's row for the guard names "the `guards.bashFileWrite` off switch", and the doc's consumer-config description lists the `guards` section.
