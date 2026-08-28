---
Title: apply fails loudly when a written file imports from a file it skipped
Status: ready-for-agent
Blocked by: none
---

## What to build

Twice in a row a release has left a consumer with a written file importing
from an unwritten one, and both times `apply` exited zero and the consumer
found out later through an unrelated broken test suite:

- v2.0.0: `apply` wrote `scripts/lib/skills-contract.mjs`, which imports
  `scripts/lib/dist-build.mjs`, without writing `dist-build.mjs`.
- v2.3.0: `apply` wrote `.claude/hooks/lib/quality-gate-decision.mjs`, which
  imports `buildForeignClaimWarning` from `./report-gate-failure.mjs`, while
  skipping `report-gate-failure.mjs` (stranded by the marker desync fixed in
  ticket 24).

Ticket 24 fixed the desync _cause_; this ticket is the guard that makes the
next instance cheap, whatever its cause turns out to be — a skip is
legitimate (a real local edit) and can still break an import. Per the
consumer handoff this must not close as a duplicate of 24.

The invariant: `apply` must not report success when the set of files it
wrote references, via relative static imports, a seedling-owned file whose
on-disk content it knowingly left stale. Concretely, after the write phase
in `scripts/lib/dist-apply.mjs` / `bin/seedling.mjs`:

- For each created/updated `.mjs` file, parse its relative static `import`
  specifiers (a regex over `import … from './…'` is enough; no resolver
  needed).
- If a specifier resolves to a path in the skip list — a file apply ships
  but declined to overwrite because it's locally edited — report it
  prominently and exit non-zero, naming both the importer and the stale
  dependency, with the `node_modules/seedling` verbatim-copy workaround
  (now in README.md) in the message.
- Imports resolving outside the dist file set, or to files apply just
  wrote/repaired, are none of apply's business — no false alarms on
  consumer code.

Checking that named exports actually exist in the skipped file is out of
scope; "written file depends on a file left stale" is the cheap, sufficient
signal — both historical instances would have been caught by it.

## Acceptance criteria

- [ ] An apply that writes a file whose relative import points at a file in
      the skip list exits non-zero and names both the written importer and
      the skipped dependency
- [ ] The error message points at the verbatim-copy-from-`node_modules`
      workaround documented in README.md
- [ ] An apply whose skipped files are imported by nothing it wrote behaves
      exactly as today, exit zero, no new output
- [ ] Relative imports into consumer-owned (non-dist) paths never trigger
      the guard
- [ ] Regression tests for the three cases above live alongside the
      existing dist-apply tests and pass
