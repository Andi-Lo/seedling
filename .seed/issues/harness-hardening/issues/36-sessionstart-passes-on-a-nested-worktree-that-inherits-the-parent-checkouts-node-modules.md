---
Title: SessionStart passes on a nested worktree that inherits the parent checkout's node_modules
Status: ready-for-agent
Blocked by: none
---

## What to build

Every implementation session runs in a worktree — `seed:start` refuses to bind a claim from the
main worktree at all (`mainWorktreeRefusal` in `.seed/scripts/lib/seed-start.mjs`), and
`EnterWorktree` creates that worktree inside `.claude/worktrees/<slug>/`, i.e. **inside the main
checkout**. A fresh worktree has no `node_modules` of its own, so Node's upward resolution walks
past it and lands on the main checkout's. `planSessionStart`'s dependency probe
(`.claude/hooks/lib/session-start.mjs`) resolves, reports `{ ok: true }`, and nobody is ever told
to install anything. Verified live in this repo: from
`.claude/worktrees/fix-gitignore-stub-index-md/.claude/hooks/session-start.mjs`, `prettier`
resolves to `I:\workspace\seedling\node_modules\prettier\index.cjs`, and `npm run lint` runs
from the worktree using the parent's `node_modules/.bin`.

That fallback is sometimes correct, and the probe's own comment says so deliberately — a
single-package worktree whose lockfile matches the checkout that owns the installed tree is
genuinely fine, and installing a second copy per worktree would waste minutes and disk for
nothing. It is wrong in two cases the probe can't currently distinguish:

- **The repo uses npm workspaces.** The hoisted workspace links in the owning checkout are
  absolute paths into the owning checkout's own source. In `velato` (the consumer where this was
  reported), `node_modules/web -> /i/workspace/velato/packages/web`. A worktree that has its own
  `node_modules` is unaffected — npm rewrites those links to point at the worktree's own
  `packages/`. But a worktree that _inherits_ resolves workspace imports to the **main checkout's**
  sources rather than the ones being edited, silently and with no error anywhere.
- **The branch changed dependencies.** The worktree's `package-lock.json` describes a tree that
  was never installed, so a newly declared dependency fails with `MODULE_NOT_FOUND` even though
  `package.json` lists it, and a bumped one runs at the parent's version. The preflight whose
  whole job is to catch this (ticket 01) has already said the environment is ready.

The discriminator that keeps this from becoming noise is **not** "does this worktree have its own
`node_modules`" — none of this repo's three live `.claude/worktrees/` checkouts has one, so
that test would fire on every session. It is "do the dependencies this branch declares match the tree it resolves against",
which the two conditions above answer precisely: a workspaces repo can never inherit correctly,
and a byte-identical `package-lock.json` means the inherited tree is the right one.

Verified in `velato`, the consumer where this was reported: four of its five live worktrees have
their own `node_modules` with correct self-pointing workspace links and resolve fine; the fifth,
`impeccable-shape-next`, has none, and from it `require.resolve('web/package.json')` returns the
**main checkout's** `packages/web` — a package that worktree is meant to be editing. So the
detection must stay narrow: against that repo's real state the rule above fires once and stays
silent four times.

**Recommended: teach `planSessionStart` where the resolved dependency actually lives.** Add a
second injected probe alongside `probeDependency` — `probeDependencyOwner`, returning the
directory that owns the resolved `node_modules` (derived in the wrappers from
`createRequire(import.meta.url).resolve('prettier')`, so it reproduces the same real resolution
the existing probe does) — plus the hook's own `repoRoot`. When the two differ the tree is
inherited, and the plan reports a problem only under the two conditions above; otherwise it stays
silent, which is exactly the case the existing comment protects. On a positive detection the hook
does not merely warn — it runs `npm install` in the worktree (see § Decisions). This is the seam where worktree entry
actually happens in this pipeline. `/orchestrate` never creates a worktree (`SKILL.md` §1: "in this
same worktree") — a session is put in one either by `EnterWorktree` or by the session-level worktree
option chosen at session creation, which is how the reporter reaches it before invoking the skill.
Both paths run `SessionStart`, and every subagent spawned inside runs `SubagentStart`; both hooks
are already wired, tested, and shipped.
Cost: two extra file reads per session start, and a heuristic that still misses a tree that is
stale against its own lockfile — a fault neither probe can see today either.

Weighed and not recommended:

- **A git `post-checkout` hook that installs at worktree creation.** `git worktree add` does fire
  `post-checkout` with cwd set to the new worktree, so the seam is real. But `.git/hooks/` is not
  tracked, so `scripts/lib/dist-manifest.mjs` cannot ship one; making it shippable needs
  `core.hooksPath` pointed at a tracked directory, registered by a `git config` command no
  checkout carries — the same "silently absent until the worst moment" failure `spec.md` rejected
  a custom merge driver for, only now it also hijacks the hook path repo-wide and collides with
  any consumer using husky or lefthook. Neither this repo nor `velato` sets `core.hooksPath` or
  uses a hook manager today (checked), so the collision is a risk to arbitrary consumers rather
  than a present one — but the registration problem alone sinks it.
- **Warn only, and leave the install to the developer.** The advisory shape both env hooks already
  have, at the cost of still requiring someone to read the message and act on it — which is exactly
  what did not happen for `impeccable-shape-next`. Rejected in favour of installing; see § Decisions.
- **Copy or junction the parent's `node_modules` into the worktree.** A directory junction just
  restates the inheritance explicitly and fixes nothing; a real copy is slow on Windows at
  `node_modules`' file counts; and both are _wrong_ in the one case that matters — when the branch
  changed `package.json`, the copied tree is stale in exactly the same silent way the inherited
  one is. `npm install` run from the worktree is the correct remedy and is already what
  `npm run setup` does: verified in a scratch repo that `npm install` from a nested directory
  with its own `package.json` writes `<nested>/node_modules` and leaves the parent's untouched.
- **Create worktrees outside the main checkout** (e.g. a sibling `../seedling-worktrees/<slug>`),
  so upward resolution cannot reach the parent and the existing probe fails honestly with no new
  logic. Cost: seedling doesn't own the creation point — `EnterWorktree` hardcodes
  `.claude/worktrees/` and rejects entering a path outside it — so this means abandoning the tool
  `docs/WORKFLOW.md` Phase 3 names as the fix for the main-worktree refusal, and
  `worktree-sync/spec.md` already puts creating and entering worktrees out of scope.
- **Check it in the `Stop` gate** (`GATE_STEPS`). Cheapest to add, at the cost of firing after a
  whole turn's work was built against the wrong tree — the opposite of ticket 01's "before the
  first edit, while context is cheap" design.

The fix lands entirely in files already shipped by `scripts/lib/dist-manifest.mjs`'s `copy` tier
(`.claude/hooks/session-start.mjs`, `subagent-start.mjs`, `lib/session-start.mjs`, and its test),
so consumers pick it up through the normal apply flow with no manifest change.
`skills/orchestrate/SKILL.md` needs no edit — its §1 note already delegates per-subagent
readiness to `subagent-start.mjs`, which stays true.

## Acceptance criteria

- [ ] `planSessionStart` accepts the repo root and a `probeDependencyOwner` injection, and reports
      an inherited `node_modules` as a problem when — and only when — the repo root's
      `package.json` declares `workspaces`, or its `package-lock.json` differs from the owning
      root's
- [ ] A worktree in a single-package repo whose lockfile matches the owning checkout's produces no
      warning, so the common case the probe deliberately allows stays silent
- [ ] On a positive detection the hook runs `npm install` in the worktree, after announcing the
      worktree and the inherited `node_modules` it resolved to
- [ ] The install is serialised behind an exclusive per-worktree lock; a spawn that cannot take the
      lock emits the advisory message and returns immediately rather than waiting or installing
- [ ] A failed or unavailable install degrades to the existing advisory message naming
      `npm run setup` — neither hook ever blocks a session or a spawn
- [ ] Both `.claude/hooks/session-start.mjs` and `.claude/hooks/subagent-start.mjs` pass the new
      injection, so the check fires at session start and at every subagent spawn
- [ ] `.claude/hooks/lib/session-start.test.mjs` covers all four detection shapes: not inherited,
      inherited with a matching lockfile and no workspaces (silent), inherited in a workspaces repo,
      and inherited with a diverged lockfile — plus lock-held and install-failure, both degrading to
      the advisory message
- [ ] `docs/agents/quality-gate-hooks.md`'s `session-start.mjs` paragraph and `probeDependency`'s
      own header comment in `.claude/hooks/lib/session-start.mjs` are corrected — both currently
      state that an inheriting worktree passing is the intended outcome, without qualification
- [ ] `npm run format` and `npm run lint` pass, and `npm run test:scripts` passes

## Decisions

Both settled by the maintainer on 2026-09-02; recorded here so the implementation does not re-open
them.

- **Install, do not merely warn.** On a positive detection the hook runs `npm install` in the
  worktree itself. This is a deliberate widening of what these hooks do — `session-start.mjs` and
  `subagent-start.mjs` have only ever been advisory — accepted because the advisory shape is what
  failed in practice. Consequences the implementation must handle: the install is a multi-minute
  unattended write, so it announces what it is doing before starting; and if it fails for any
  reason it falls back to the existing advisory message rather than blocking or throwing,
  preserving the guarantee that neither hook can stop a session or a spawn.

- **The check fires on every `SessionStart` and every `SubagentStart`**, with no suppression state
  on disk — matching the existing "Dependencies are not installed." message. Note this is
  self-silencing rather than repetitive: once an install succeeds the tree is no longer inherited,
  so the detection stops firing on its own. In an `/orchestrate` batch the steady state is silence,
  not one line per subagent.

- **Serialise the install behind a lock.** Follows from the two decisions above rather than being
  chosen independently: `/orchestrate` can spawn subagents concurrently, and `SubagentStart` firing
  for each of them would otherwise start several `npm install` runs against the same worktree at
  once, which can corrupt `node_modules`. Take an exclusive lock in the worktree before installing;
  a spawn that cannot take it neither waits nor installs — it emits the advisory message and
  returns, so no subagent spawn is ever delayed by an install another spawn started.
