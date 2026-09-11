---
Title: Wire ast-grep into the Stop gate, seeded with three structural rules
Status: ready-for-agent
Blocked by: none
---

## What to build

A structural-lint layer, in-process (no subprocess spawn, matching how Prettier/ESLint are
already invoked from `format-and-index.mjs`), enforced by the `Stop` gate. Ships as a
`harness`-class `rules/` directory so it travels to every consumer via `apply`. Live from the
start with three rules:

1. A `child_process` spawn using `shell: true` combined with non-literal (interpolated or
   concatenated) input — the exact Windows command-injection shape
   [ADR 0002](../../../../docs/adr/0002-portable-dependency-free-hook-scripts.md) documents
   avoiding by hand for `npx eslint`.
2. An `npx <tool>` invocation anywhere under `.claude/hooks/**` or `scripts/**` — the `.cmd`-shim
   hazard ADR 0002 also names.
3. A structural replacement for `scripts/lib/dist-apply.mjs`'s `FROM_RE` regex broken-import
   guard, matching real `import`/`export ... from` statement nodes instead of any quoted text
   containing the word `from` — closing ticket 28's comment/string false-positive class by
   construction rather than by tightening the regex further.

## Background

Found during a harness review (2026-09-11) that also surfaced tickets 44 and 45. `scripts/lib/skills-contract.mjs` and `.seed/scripts/lib/seed-tracker.mjs` do the same
"regex standing in for a real parser" thing rules 1–3 above retire for imports; not in scope
here, but the same technique applies if either becomes a problem later.

## Acceptance criteria

- [ ] `@ast-grep/napi` is a devDependency (with any needed `allowScripts` entry), invoked via its
      programmatic API — never spawned as a CLI subprocess
- [ ] A new `rules/` directory (or similar) holding the three rules ships as `harness`-class in
      `scripts/lib/dist-manifest.mjs`, so it reaches consumers via `apply`
- [ ] A new `GATE_STEPS` entry runs the rules against the repo and fails the `Stop` gate on any
      match, reporting only the failing rule's own violations (matching the existing
      `buildGateFailureDecision` shape)
- [ ] A fixture file tripping each of the three rules is caught; a fixture using the safe form of
      each (e.g. `execFileSync` with an argument array) is not
- [ ] The existing ticket-28 regression cases (relative path inside a line comment, block
      comment, string literal) still pass under the new rule, and real static imports
      (single-line, multi-line, bare side-effect, re-export) still register
- [ ] `npm run format`, `npm run lint`, and `npm run test:scripts` all pass
