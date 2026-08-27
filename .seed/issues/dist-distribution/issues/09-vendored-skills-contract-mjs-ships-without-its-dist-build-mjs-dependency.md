---
Title: Vendored skills-contract.mjs ships without its dist-build.mjs dependency
Status: done
Blocked by: none
---

## What to build

Reported by a consumer repo (velato): a fresh checkout's `npm run test:scripts` dies at import
resolution —

```
Error [ERR_MODULE_NOT_FOUND]: Cannot find module '.../scripts/lib/dist-build.mjs'
  imported from .../scripts/lib/skills-contract.mjs
```

Root cause, confirmed directly against this repo (not just the consumer report): `scripts/lib/skills-contract.mjs` imports `listFilesRecursive` from `./dist-build.mjs`
([skills-contract.mjs:10](../../../../scripts/lib/skills-contract.mjs)), and `skills-contract.mjs`
is in `MANIFEST.copy`. But `dist-build.mjs` sits in `MANIFEST.exclude`
([dist-manifest.mjs:127](../../../../scripts/lib/dist-manifest.mjs)) — reasoned about there as
maintainer-only build machinery, which it mostly is, except one consumer-facing file now depends
on it. `buildDist` ships the importer without its import target.

The same static-import chain goes one level deeper: `dist-build.mjs` itself does
`import { MANIFEST } from './dist-manifest.mjs'` at module scope, and `dist-manifest.mjs` is
_also_ in `MANIFEST.exclude`. Shipping `dist-build.mjs` alone without `dist-manifest.mjs` would
just move the same `ERR_MODULE_NOT_FOUND` one file down — Node resolves every static import at
load time regardless of which named export is actually used.

A second, related gap: `scripts/lib/skills-contract.test.mjs` (also vendored) hard-codes the "real
skills dir" as `<repo>/skills`
([skills-contract.test.mjs:29](../../../../scripts/lib/skills-contract.test.mjs)). That layout is
seedling's own; a consumer's Skills land at `.claude/skills` (the `directories` manifest tier's
`to:`). Once the import bug above is fixed, this vendored test would still fail in a consumer —
`ENOENT` instead of `ERR_MODULE_NOT_FOUND` — because it looks in a directory that only exists in
seedling's own tree.

Fix:

1. Move `scripts/lib/dist-build.mjs` and `scripts/lib/dist-manifest.mjs` from `MANIFEST.exclude` to
   `MANIFEST.copy` in `scripts/lib/dist-manifest.mjs`, so the import chain
   `skills-contract.mjs` → `dist-build.mjs` → `dist-manifest.mjs` fully resolves in a vendored
   tree. (`dist-build.test.mjs` stays excluded — `test:scripts`'s glob only picks up
   `scripts/lib/*.test.mjs` files that actually ship, and only `skills-contract.test.mjs` does.)
2. Add a guard test to `scripts/lib/manifest-coverage.test.mjs` (or a sibling file) that parses
   every shipped `.mjs` file's relative (`./`, `../`) imports and asserts each resolves to another
   path also in `MANIFEST.copy` (or under a shipped `directories` tree) — so an import shipped
   without its dependency fails seedling's own `test:scripts`, not a consumer's fresh checkout.
   This is the regression test for this bug: written first, it must fail against today's manifest.
3. Make `skills-contract.test.mjs`'s "real skills dir" resolution tolerant of both layouts —
   prefer `<repo>/skills` when present (seedling's own tree, unchanged), fall back to
   `<repo>/.claude/skills` (a vendored consumer tree) — with its own test proving the fallback via
   a temp directory that only has the consumer layout.

Out of scope: a fully general "sync follows transitive imports automatically" mechanism. The guard
test in (2) is the durable-enough safety net for a hand-maintained manifest; building an
auto-following sync tool is a bigger design than this bug warrants.

## Acceptance criteria

- [x] `scripts/lib/dist-build.mjs` and `scripts/lib/dist-manifest.mjs` are in `MANIFEST.copy`, not
      `MANIFEST.exclude`.
- [x] A new test fails against the pre-fix manifest (import shipped without its dependency) and
      passes after the fix — proving the guard actually guards.
- [x] `skills-contract.test.mjs`'s real-skills-dir test passes unchanged in this repo, and a new
      test proves the `.claude/skills` fallback works when only that layout is present.
- [x] `node --test scripts/lib/manifest-coverage.test.mjs scripts/lib/skills-contract.test.mjs
    scripts/lib/dist-build.test.mjs` passes. (Full `npm run test:scripts` also passed at
      verification time; a separate, unrelated `.claude/skills/` mirror investigation is tracked
      at `harness-hardening/issues/21`, not a blocker for this ticket.)
- [x] `npm run build` followed by loading `dist/scripts/lib/skills-contract.mjs` (or an equivalent
      check against the built `dist/` tree) confirms the import actually resolves end to end, not
      just via the manifest data.

## Comments

Verified end to end, not just via the manifest data: `npm run build`, then copied `dist/` to an
isolated directory outside this repo tree entirely. Dynamically importing `dist-build.mjs` from
that copy resolved `listFilesRecursive` correctly, and running `node --test scripts/lib/*.test.mjs`
from inside the copy — the exact glob `test:scripts` runs in a consumer — passed clean, including
`skills-contract.test.mjs`'s real-skills-dir test against the copy's `.claude/skills/` (confirmed
present with no top-level `skills/` in the copy, so the fallback added in this ticket was the path
actually exercised, not a coincidence).
