---
Title: The seed command is discoverable and completes its subcommands in pi
Status: done
Blocked by: 02
---

## What to build

Make `/seed` discoverable in Pi's interactive slash-command menu and complete its first argument with Seed command names and descriptions. The input alias from #02 runs when submitted but provides no command discovery or argument hints.

Register the native command from `session_start` only in TUI mode. Forward it to `/skill:seed` with explicit skill expansion and preserve the user's arguments. Keep the existing input transform in print, JSON, and RPC modes; these modes must not register the native command, whose asynchronous forwarding previously allowed print mode to dispose the session early. `/seed` alone retains the existing help behavior.

Read the command names and descriptions from the installed router's `## Commands` table. Do not maintain a second catalog or suggest entries from `## Methods`. Complete only the command token; leave command arguments to Pi's normal completion behavior. Preserve `/skill:seed` and the hook continuation cap.

Placement: `scripts/pi/commands/` inside the Seed bundle, grouping the command-discovery sub-concern as the Pi feature grows. Extend the shim's existing registration seam and keep tests beside their code. No third-party runtime dependency, generated catalog, custom editor, or searchable picker.

## Acceptance criteria

- [x] A real Pi session confirms that registration during `session_start` appears in its interactive command registry and exposes argument completions; other modes retain the input alias without native registration.
- [x] `/seed` appears in interactive command discovery with a description and forwards empty or populated arguments to the Seed skill with expansion enabled.
- [x] Empty-prefix completions list all router Commands with descriptions; partial prefixes filter the list, and Methods never appear.
- [x] Completing a command preserves its following arguments, and command arguments fall back to Pi's normal completions.
- [x] Tests prove the catalog follows router content rather than a separate hard-coded list.
- [x] `/skill:seed` still works; real Pi smoke tests exercise native interactive-mode forwarding and the existing print/JSON invocation paths without a login or subscription quota.
- [x] `npm run lint` and `npm run test:scripts` pass, and `sync --pi` installs the updated shim idempotently.

## Built

- `.claude/skills/seed/scripts/pi/commands/discovery.mjs` holds `commandCompletions(router, prefix)` and `registerSeedCommand(pi, mode, onInvoke)`. Its adjacent test checks catalog changes, descriptions, filtering, mode isolation, and argument forwarding. The `commands/` subfolder groups the Pi feature's discovery concern as its flat file count grows.
- `.claude/skills/seed/scripts/pi/shim.mjs` registers the command from `session_start` in TUI mode. Invocation resets the Stop continuation cap and sends `/skill:seed` with skill expansion enabled. Print, JSON, and RPC modes retain the existing input transform. The adjacent shim test covers the lifecycle wiring and cap reset.
- Command names and descriptions come from the installed router's Commands table, resolved relative to the module. Methods and completed command arguments produce no suggestions. Pi's own autocomplete provider applies selections; no editor override, picker, duplicated catalog, or runtime package is added.
- A Pi 1.4.0 SDK lifecycle probe confirmed that registration during `session_start` reaches the command registry in TUI mode and stays absent in print, JSON, and RPC modes. This permits interactive discovery without the early disposal observed when a registered command forwards a prompt in print mode.
- A smoke run used the real Pi loader, TUI-mode session bindings, and `CombinedAutocompleteProvider` against a scratch installation. `/se` discovers the native command; `/seed ` lists 16 described commands; `/seed re` filters to `research`, `review`, and `remember`; selecting `review` preserves the trailing `master` argument. This checks Pi's completion implementation, not a visual terminal session.
- The same smoke harness uses a scripted localhost provider without a login or subscription quota. Native `/seed help`, bare `/seed`, and `/skill:seed help` complete through the TUI lifecycle. Both spellings also complete through the actual print and JSON CLIs. Every run retains the env guard, Bash session identity, and two-continue Stop cap.
- Verification: 29 Pi module tests pass. The full suite reports 937 passed, 1 existing skip, and no failures across 938 tests. Lint passes with no errors; the structural check reports no warnings. Local smoke and suite evidence lives in `.tmp/pi-discovery-smoke.log` and `.tmp/pi-discovery-suite.log`.
- `sync --pi` installed the new discovery module and updated shim in this checkout; a second run reports `Already up to date.` Reload Pi to activate the native command and its completions.
