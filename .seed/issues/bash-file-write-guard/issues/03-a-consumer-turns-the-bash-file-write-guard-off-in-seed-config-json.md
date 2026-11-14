---
Title: A consumer turns the Bash file-write guard off in .seed/config.json
Status: done
Blocked by: 01
---

## What to build

The spec's off switch (user stories 27–31, and the off-switch half of 35; Implementation Decisions "The registry entry", "Consumer config", "The hooks doc"): a committed `"guards": { "bashFileWrite": false }` silences the guard, and nothing else does.

What the spec does not say:

- **Independent of 02.** The switch gates the registry entry, so it silences every form whichever ticket added it; 02 and 03 can close in either order.

## Acceptance criteria

- [x] The consumer config defaults gain a `guards` section, `{ bashFileWrite: true }`, merged one level deep like the other sections.
- [x] The registry entry "reads `readConsumerConfig(root).guards.bashFileWrite` and returns nothing when that is `false`; any other value, or no `guards` section, keeps the guard on."
- [x] A `dispatch('PreToolUse', ...)` test with `"guards": { "bashFileWrite": false }` in a temporary `.seed/config.json` lets a heredoc into a file through, and one with no config file denies it.
- [x] No env var and no per-command marker bypasses the guard, and the deny reason still never names the switch.
- [x] The quality-gate hooks doc's row for the guard names "the `guards.bashFileWrite` off switch", and the doc's consumer-config description lists the `guards` section.

## Built

- `gate/config.mjs`: `DEFAULT_CONFIG` gains `guards: { bashFileWrite: true }`, merged one level deep by `mergeConsumerConfig` like every other section.
- `hooks/registry.mjs`: the `Bash file-write guard` entry returns nothing when `readConsumerConfig(event.root).guards.bashFileWrite` is `false`; any other value keeps it on. It reads no env var, and the guard's reason, tested in 01 to name no config key, is unchanged.
- `hooks/dispatch.integration.test.mjs`: one test runs a heredoc into a file through `seed.mjs hook PreToolUse` with no config file (denied), then with `{ "guards": { "bashFileWrite": false } }` in `.seed/config.json` (passed).
- `docs/quality-gate-hooks.md`: the guard's row names the `guards.bashFileWrite` off switch, and Reconfiguring lists the `guards` section.
