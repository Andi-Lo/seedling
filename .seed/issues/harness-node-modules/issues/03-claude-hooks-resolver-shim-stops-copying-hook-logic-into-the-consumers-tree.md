---
Title: claude hooks resolver shim stops copying hook logic into the consumer's tree
Status: wontfix
Blocked by: none
---

## What to build

Each `.claude/hooks/<name>.mjs` file currently ships as a full copy of the hook's implementation
(`copy`-tier, `harness`-class). This ticket shrinks each one to a small resolver shim: locate
`node_modules/seedling` by walking upward from the hook's own location — the same mechanism
`.claude/hooks/lib/session-start.mjs`'s `dependencyOwnerRoot`/`probeDependencyOwner` already use
diagnostically (via `require.resolve('prettier')`) — then dynamically `import()` and delegate to
the real implementation living in the installed package, piping stdin/stdout through unchanged.
`.claude/settings.json`'s hook `command` strings need no change: they still invoke
`node $CLAUDE_PROJECT_DIR/.claude/hooks/<name>.mjs`, which is now the shim rather than the full
implementation.

This indirection (rather than pointing `command` straight at
`$CLAUDE_PROJECT_DIR/node_modules/seedling/...`, the spec's first rejected alternative) exists
because a fresh worktree under `.claude/worktrees/<slug>/` has no `node_modules` of its own yet,
so a literal path there doesn't exist even though the package is reachable via Node's own upward
module resolution — and `session-start.mjs` (the hook responsible for detecting and repairing
exactly that situation) has to be able to run in the first place to do so. A worktree-creation
`node_modules` symlink (the spec's second rejected alternative) was already ruled out for the
adjacent inherited-`node_modules` problem by `harness-hardening` ticket 36, for a reason that
applies unchanged here: a workspaces repo's hoisted links would still point at the parent
checkout's own packages, silently resolving a worktree's hooks from the wrong install.

This ticket also converts `run-quality-gate.mjs`'s static
`import { GATE_STEPS } from './lib/quality-gate-steps.mjs'` to a dynamic import resolved against
`path.join(process.env.CLAUDE_PROJECT_DIR, '.claude/hooks/lib/quality-gate-steps.mjs')`.
`quality-gate-steps.mjs` stays `config`-class and copied — consumers edit it per-project — so a
static sibling-relative import would otherwise silently pick up seedling's own default
`GATE_STEPS` once `run-quality-gate.mjs` itself lives in `node_modules/seedling`, discarding the
consumer's reconfiguration.

Finally, it folds in `scripts/check-skills-contract.mjs` (and, by import,
`scripts/lib/skills-contract.mjs`, `scripts/lib/dist-build.mjs`, and `scripts/lib/dist-manifest.mjs`)
— per ticket 01's own recommendation. `check-skills-contract.mjs` is invoked from
`quality-gate-steps.mjs`'s `GATE_STEPS` as a literal command string, not through `npm run`, so it
hits the identical worktree-with-no-own-`node_modules` resolution problem this ticket already
solves for the rest of `.claude/hooks/`, rather than ticket 01's simpler `npm run`-only
mechanism. Folding it in also finally lets `scripts/lib/dist-build.mjs`/`dist-manifest.mjs` —
seedling's own internal packaging tooling, not anything a consumer needs — stop shipping into
every consumer's tree at all, since nothing consumer-facing will import them anymore once
`skills-contract.mjs` resolves them from `node_modules/seedling` instead.

**Recommended approach:** the resolver-shim design this feature's spec already works out in
detail (extending `session-start.mjs`'s existing upward-resolution probe from a diagnostic use to
the primary loading mechanism).

**Alternatives considered** (already weighed and rejected by the spec itself, restated above for
this ticket's own record): a direct `$CLAUDE_PROJECT_DIR`-relative path with no shim, and a
worktree-creation `node_modules` symlink.

## Acceptance criteria

- [ ] A shared resolver helper (extending or sitting beside `session-start.mjs`'s
      `dependencyOwnerRoot`/`probeDependencyOwner`) locates `node_modules/seedling` by walking
      upward from the hook's own location, tested with an injected/fake `node_modules` layout the
      way `session-start.test.mjs` already tests worktree/workspaces/lockfile-mismatch shapes.
- [ ] Every `.claude/hooks/<name>.mjs` file that currently ships a full implementation shrinks to
      a resolver shim that dynamically imports and delegates to the real implementation in
      `node_modules/seedling`, piping stdin/stdout through unchanged; `.claude/settings.json`'s
      hook `command` strings are unchanged.
- [ ] `run-quality-gate.mjs` dynamically imports `quality-gate-steps.mjs` from
      `$CLAUDE_PROJECT_DIR/.claude/hooks/lib/`, and a consumer's locally-edited `GATE_STEPS`
      (reordered steps, a dropped step, an added step) is still respected once
      `run-quality-gate.mjs` itself runs from `node_modules/seedling`.
- [ ] `scripts/check-skills-contract.mjs`'s invocation (from `quality-gate-steps.mjs`'s
      `GATE_STEPS`) resolves and runs correctly via the same shim mechanism.
      `scripts/lib/dist-build.mjs` and `scripts/lib/dist-manifest.mjs` move from `MANIFEST.copy`
      to `MANIFEST.exclude` and no longer ship into a consumer's tree at all.
- [ ] Every hook and the quality gate behave identically for a consumer working from a plain
      (non-worktree) checkout, verified by the existing hook-lib test suites
      (`.claude/hooks/lib/*.test.mjs`) still passing when run via `test:scripts` from
      `node_modules/seedling`.
- [ ] The Stop-gate, session-start, and every other hook still work correctly from inside a
      worktree under `.claude/worktrees/<slug>/`, which has no `node_modules` of its own —
      verified by actually creating such a worktree and running a session inside it.
- [ ] A dry run (or scratch clone) against a real consumer shows `.claude/hooks/` shrinks to
      shim-sized files with no behavior change, and that `check-skills-contract.mjs`'s chain no
      longer copies `dist-build.mjs`/`dist-manifest.mjs`.

## Open Questions

- **What happens when the upward resolution fails outright** — a genuinely broken install (no
  `node_modules/seedling` reachable from anywhere), as opposed to an inherited-but-valid worktree
  case. This feature's spec flags this as unresolved in its own Further Notes:
  `session-start.mjs`'s existing probe is proven only as a diagnostic check, not yet exercised as
  the primary mechanism a hook depends on to run at all. Recommended default: the shim fails
  loudly with a clear "seedling not found in any node_modules, run npm install" message rather
  than silently no-op'ing — a hook that visibly errors beats one that silently does nothing — but
  the exact failure surface (stderr + non-zero exit vs. something Claude Code's hook runner
  treats specially) needs a decision grounded in how Claude Code actually surfaces a failed hook.
- **Whether the shim resolves `node_modules/seedling` via a plain, `require.resolve`-style path
  lookup, or whether seedling's own `package.json` needs an `exports` map naming stable
  subpaths.** The spec calls this out explicitly as unresolved, and every shimmed hook file needs
  one consistent answer: a raw path join into the installed package's file layout is not a
  compatibility contract the way a named `exports` map is, so a future seedling release could
  otherwise move a file a shim reaches by raw path and break every consumer silently. Recommended
  default: add an `exports` map — a small, one-time addition to `package.json` — since its
  absence would make every shimmed file's on-disk path a de facto frozen API with no way to
  signal a breaking move.

## Comments

Closed `wontfix` (2026-10-27). [ADR 0010](../../../../docs/adr/0010-seedling-writes-only-paths-it-owns.md) rejects running harness code from `node_modules/seedling`; the `seed-bundle` feature (`.seed/issues/seed-bundle/spec.md`) moves the code into the Seed bundle instead.
