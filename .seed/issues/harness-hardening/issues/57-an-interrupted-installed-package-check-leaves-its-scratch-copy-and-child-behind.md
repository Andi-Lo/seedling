---
Title: An interrupted installed-package check leaves its scratch copy and child behind
Status: done
Blocked by: none
---

## What to build

`runInstalledPackageCheck` copies the package into `node_modules/.consumer-suite-test-*` and runs the consumer suite there with `spawnSync`. Cleanup sits in a `finally`. A SIGTERM or SIGINT kills the process before the `finally` runs, and `spawnSync` blocks the event loop, so a signal handler could not run either. The copy stays in `node_modules` and the consumer-suite child keeps running as an orphan.

Found by the Batch review of #53 (Correctness axis), which reproduced it with a fake runner that sleeps. The nested test it replaced leaked the same way, so the defect predates #53.

The check runs the child asynchronously. On SIGINT or SIGTERM it stops the child, removes the copy, and then lets the signal take its default effect on the process. `release.mjs` and `test:scripts:installed` wait for it.

## Acceptance criteria

- [x] Sending SIGTERM to a running `runInstalledPackageCheck` removes its `node_modules/.consumer-suite-test-*` copy and stops its child before the process exits; a test shows it.
- [x] A run that finishes normally still returns the child's exit status, and a child killed by a signal or a spawn error still counts as a failure.
- [x] `npm run test:scripts:installed` and `npm run release` behave as before for a passing and a failing check.

## Built

- `runInstalledPackageCheck` in `scripts/lib/installed-package-check.mjs` is now async: it runs the consumer suite with `spawn`, resolves to its exit status (`null` from a signal counts as 1), and on SIGINT or SIGTERM kills the child, removes the copy, and re-raises the signal so the process still dies by it. A signal that arrives during the synchronous copy skips the spawn. `releaseRepo` in `scripts/lib/release-flow.mjs` awaits its `checkInstalled`, and `scripts/release.mjs` and `scripts/test-installed.mjs` await in turn.
- Seam: `scripts/lib/installed-package-check.test.mjs`, new because the entry point had no test file. It adopts the review's reproducer and adds the exit-status and signal-killed cases, each against a scratch package whose runner is a stub. The interrupt test also asserts the child pid is gone. Listed in `SCRIPTS_LIB_EXCLUDES` and `MANIFEST.exclude` like the other release tests.
- Checked at the observed level: `node scripts/test-installed.mjs` killed with SIGTERM five seconds in exited 143 and left no `.consumer-suite-test-*` directory and no running consumer-suite process. An uninterrupted run still passes in 31 s.
- Not covered: nothing yet pins that `scripts/release.mjs` passes the real check to `releaseRepo` (an advisory from the #53 review).
