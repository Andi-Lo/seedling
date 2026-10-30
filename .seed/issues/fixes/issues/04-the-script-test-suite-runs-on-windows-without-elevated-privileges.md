---
Title: The script test suite runs on Windows without elevated privileges
Status: ready-for-agent
Blocked by: none
---

## What to build

Make the existing script test suite run on Windows under an ordinary user account. The Pi-host work exposed 13 failures that reproduce on unchanged commit `d278b20`; they are test-harness portability defects, not failures introduced by the Host shim.

Keep the existing behavioral coverage. Use directory junctions for Windows dependency fixtures, compare filesystem paths independently of separators, execute Bash hook strings with Bash, and pass the migration archive to tar without a drive-letter filename. Wait for the UI child to close before removing its working directory. Isolate the interrupted-check driver from Node's test-runner environment, and exercise its interrupt handler without relying on Windows to deliver POSIX signals.

Existing seams: config reading, hook dispatch and checkout selection, the installed package tree, the tracker UI through its CLI, migration fixtures, and installed-package cleanup. Existing failing tests are the regressions; no test is skipped to make the suite green.

## Acceptance criteria

- [ ] Config and hook-checkout tests accept the platform's filesystem path representation while checking the same file or checkout.
- [ ] Formatter tests run the consumer's real Prettier without elevated symlink privileges.
- [ ] Frozen-hook tests execute the installed Bash command and retain the foreign-repository safety assertions.
- [ ] Migration tests extract the v4 fixture from a Windows drive and run their assertions.
- [ ] UI tests wait for process closure before removing either worktree.
- [ ] The installed-package interruption test starts its child, interrupts the check, and verifies that both the child and temporary package copy are gone on Windows.
- [ ] `npm run lint` and the complete `npm run test:scripts` pass in the live Pi shell.
