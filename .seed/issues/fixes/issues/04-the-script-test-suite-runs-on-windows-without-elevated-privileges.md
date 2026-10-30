---
Title: The script test suite runs on Windows without elevated privileges
Status: done
Blocked by: none
---

## What to build

Make the existing script test suite run on Windows under an ordinary user account. The Pi-host work exposed 13 failures that reproduce on unchanged commit `d278b20`; they are test-harness portability defects, not failures introduced by the Host shim.

Keep the existing behavioral coverage. Use directory junctions for Windows dependency fixtures, compare filesystem paths independently of separators, execute Bash hook strings with Bash, and pass the migration archive to tar without a drive-letter filename. Wait for the UI child to close before removing its working directory. Isolate the interrupted-check driver from Node's test-runner environment, and exercise its interrupt handler without relying on Windows to deliver POSIX signals.

Existing seams: config reading, hook dispatch and checkout selection, the installed package tree, the tracker UI through its CLI, migration fixtures, and installed-package cleanup. Existing failing tests are the regressions; no test is skipped to make the suite green.

## Acceptance criteria

- [x] Config and hook-checkout tests accept the platform's filesystem path representation while checking the same file or checkout.
- [x] Formatter tests run the consumer's real Prettier without elevated symlink privileges.
- [x] Frozen-hook tests execute the installed Bash command and retain the foreign-repository safety assertions.
- [x] Migration tests extract the v4 fixture from a Windows drive and run their assertions.
- [x] UI tests wait for process closure before removing either worktree.
- [x] The installed-package interruption test starts its child, interrupts the check, and verifies that both the child and temporary package copy are gone on Windows.
- [x] `npm run lint` and the complete `npm run test:scripts` pass in the live Pi shell.

## Built

- No new code files, entry points, or application APIs. Tests stay beside their subjects, following the existing bundle and installer conventions.
- `.claude/skills/seed/scripts/gate/config.test.mjs` accepts either filesystem separator in the diagnostic. `hooks/trust.test.mjs` compares resolved checkout paths.
- `hooks/dispatch.test.mjs` and `hooks/edits/format-and-index.test.mjs`, under the same bundle scripts directory, use Windows junctions for real dependency fixtures and directory symlinks elsewhere.
- `.claude/skills/seed/scripts/seed.test.mjs` waits for the UI child's `close` event before deleting its working directory.
- `bin/migrate/migrate.test.mjs` feeds the v4 archive to tar over stdin. `bin/sync.test.mjs` invokes the fixed npm packing command through the platform shell so Windows resolves `npm.cmd`.
- `scripts/lib/frozen-hook-block-parity.test.mjs` executes the actual Frozen hook block through Bash and preserves the foreign-repository guard assertions.
- `scripts/lib/installed-package-check.test.mjs` imports the driver module through a file URL and clears `NODE_TEST_CONTEXT`. Windows uses IPC to deliver an interrupt to the driver's real signal handler; other platforms retain actual SIGTERM delivery. Both paths verify child termination and temporary-copy removal.
- Implementation: `f3b1f46`. It was recorded while pi-host #02 held the session claim; that Issue closed after this fix made its gate pass, then this session claimed this receipt. The tracker held one live claim throughout.
- Verification in the live Windows Pi shell: all 103 tests in the affected suites pass; the complete suite reports 932 passed, 1 existing skip, and no failures across 933 tests. `npm run lint` passes with no errors. Logs are local at `.tmp/windows-portability.log`, `.tmp/windows-suite.log`, and `.tmp/windows-lint.log`.
