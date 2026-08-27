# Verification: harness-hardening tickets 22 and 23

Pure fact-check of the claims in `.seed/issues/harness-hardening/issues/22-quality-gate-ignores-work-it-does-not-own.md`
and `23-seed-close-never-absorbs-another-agents-changes.md` against current source. No edits made.

## Ticket 22 — quality gate ignores work it does not own

### Claim 1: the Stop gate runs lint, typecheck, and tests over the whole tree

**PARTIALLY CONFIRMED.** The `Stop` hook is wired in `.claude/settings.json:89-104` to run
`node $CLAUDE_PROJECT_DIR/.claude/hooks/run-quality-gate.mjs` (plus a separate session-nudge hook).
`run-quality-gate.mjs:6,19-20` runs `GATE_STEPS` from `.claude/hooks/lib/quality-gate-steps.mjs`
in order via `runGateSteps` (`.claude/hooks/lib/quality-gate-runner.mjs:5-11`), blocking on the
first failing step.

The actual steps (`.claude/hooks/lib/quality-gate-steps.mjs:8-13`):

```
lint                 -> npm run lint                              (eslint .)
issue frontmatter    -> node .seed/scripts/seed-validate-issues.mjs
skills contract      -> node scripts/check-skills-contract.mjs
test:scripts         -> npm run test:scripts
```

There is **no typecheck step**, and none exists to fail — `package.json:11-27` has no `typecheck`
script at all. The comment at the top of `quality-gate-steps.mjs:1-7` says so explicitly: "this
template ships as a single package with no typecheck or app-level test script." The ticket's
"lint, typecheck and tests" framing is therefore inaccurate for this repo as it stands today —
likely inherited from the ticket author's general mental model of a quality gate, not from reading
`quality-gate-steps.mjs`. The "over the whole tree" part is accurate: `eslint .` and
`test:scripts` (`package.json:17`, globs across `scripts/lib`, `.seed/scripts/lib`, `.seed/ui`,
`.claude/hooks/lib`) both run untargeted, repo-wide.

### Claim 2: `/orchestrate` runs a subagent inside the orchestrating session's own worktree

**CONFIRMED**, and it's the ticket's load-bearing claim. `.claude/skills/orchestrate/SKILL.md:16`:
"`/orchestrate <spec-path> [#N #M ...]` runs inside this same session — no external process, no
CLI subprocess, no separate worktree. Every subagent it spawns builds in this session's own
worktree." Reinforced at line 27 ("Never run tickets concurrently... that's the whole reason this
loop is sequential rather than fanned out") and in "Why sequential, not parallel" (lines 95-99),
which explicitly rejects a per-subagent-worktree design as a rejected earlier framing. So: one
worktree, one subagent in flight at a time (spawned with `run_in_background: true`, but the
orchestrating session still waits on it before proceeding — SKILL.md:22). The ticket's premise
holds exactly as stated.

One nuance worth surfacing for scoping: the observed collision in the ticket's own "Background"
section (two-line contrast fix, a research note) wasn't a subagent-vs-subagent collision — only
one subagent is ever in flight. It was the **orchestrating parent session** editing the tree
concurrently with its own **backgrounded subagent**, which is consistent with `run_in_background:
true` (SKILL.md:22) leaving the parent free to act while the subagent works.

### Claim 3: `.seed/.sessions.json` schema — ticket path, `claimedAt`, `closedAt`, session id

**CONFIRMED**, exact field names. Current file contents (`.seed/.sessions.json:1-63`) show two
entry shapes: bare nudge entries (`nudgedAt`, `updatedAt` only) and ticket claims (`ticket`,
`claimedAt`, `updatedAt`, and `closedAt` once closed) — e.g. lines 3-8 and 43-52. The writer
functions in `.seed/scripts/lib/seed-session.mjs` confirm the shape exactly:

- `bindSession` (`seed-session.mjs:30-32`): writes `{ ticket, claimedAt: now, updatedAt: now }`
- `closeBinding` (`seed-session.mjs:36-41`): finds the entry by `record.ticket === ticket` and
  merges in `{ closedAt: now, updatedAt: now }`
- `markNudged` (`seed-session.mjs:43-45`): writes `{ nudgedAt: now, updatedAt: now }` (no `ticket`)

The session id is the object key (a UUID, e.g. `ada45b5f-33ca-451d-bc07-c13a0ddff78d`), not a
field inside the record. `resolveSessionId(env)` (`seed-session.mjs:22-24`) reads
`env.CLAUDE_CODE_SESSION_ID || env.CLAUDE_SESSION_ID || 'local'` — this is exactly "some form of
session id... already available," and it's already in use: `seed-session-hook.mjs:47` does
`payload.session_id ?? resolveSessionId(process.env)`, where `payload.session_id` comes from the
hook-event JSON Claude Code pipes to every `Stop` hook on stdin (read via
`.claude/hooks/lib/read-stdin.mjs` elsewhere, or inline `readFileSync(0, ...)` in
`seed-session-hook.mjs:20-26`).

Important gap: **`run-quality-gate.mjs` currently reads none of this.** It never calls
`readStdin()`, never touches `process.env`, and has zero session awareness (grep across
`.claude/hooks/*.mjs` for `session_id`/`CLAUDE_CODE_SESSION_ID` matches only
`.seed/scripts/seed-session-hook.mjs` and its lib). Implementing 22 means adding stdin-parsing and
`resolveSessionId` to `run-quality-gate.mjs`, following the exact pattern already proven in
`seed-session-hook.mjs:37-49` — mechanically straightforward, not a new pattern.

### Claim 4: `.claude/hooks/lib/` already has a pure-function + unit-test convention

**CONFIRMED**, strongly and by a wide margin. Existing pairs in `.claude/hooks/lib/`:
`quality-gate-runner.mjs`/`.test.mjs`, `quality-gate-steps.mjs`/`.test.mjs`,
`report-gate-failure.mjs`/`.test.mjs`, `bash-noise-trim.mjs`/`.test.mjs`,
`env-block.mjs`/`.test.mjs`, `ticket-creation-guard.mjs`/`.test.mjs`,
`format-and-index.mjs`/`.test.mjs`, `paths.mjs`/`.test.mjs`,
`regen-index-after-merge.mjs`/`.test.mjs`, `session-start.mjs`/`.test.mjs` — ten pairs. All wired
into `npm run test:scripts` via the glob `.claude/hooks/lib/*.test.mjs` (`package.json:17`). The
acceptance criterion's wording ("unit-tested in `.claude/hooks/lib/` alongside the existing hook
tests") is accurate both in location and in convention. `quality-gate-runner.mjs` itself is a good
template: pure orchestration over an injected `executeStep`, side effects pushed to the CLI
wrapper (`run-quality-gate.mjs`) — the same shape a foreign-claim detector would take.

### Claim 5: `.seed/issues/harness/spec.md` path, and "token-usage optimization" framing

**NOT CONFIRMED — the acceptance-criteria path is wrong, and the framing claim doesn't match the
current file.**

- `.seed/issues/harness/` does not exist (`ls` exits non-zero, "No such file or directory"). The
  real spec lives at `.seed/issues/harness-hardening/spec.md` (63 lines), exactly as the task
  description already suspected. The acceptance criterion's path
  (`.seed/issues/harness/spec.md`) needs correcting to `.seed/issues/harness-hardening/spec.md`
  before this ticket ships.
- The word "token" does not appear anywhere in the current `spec.md` (grepped, zero matches). The
  file's actual "What to build" opening (`spec.md:1-3`) frames the work as: "Three gaps let the
  grill → tickets → implement pipeline lose information at its seams: the harness assumes an
  environment it never establishes, it ships no Skills..., and it documents its data model and
  gates but never its rituals." That's already a correctness/completeness framing, not a
  token-budget one. `git log --oneline -- .seed/issues/harness-hardening/spec.md` shows three
  commits (`c9192b4` publish, `e639cb2` correct readiness evidence, `708ee91` define findings
  rule) — none reads like it removed a token-usage framing. Most likely explanation: the ticket
  author was recalling scope language from a different/earlier document (or from this ticket set's
  general "harness hardening" spec, plural, elsewhere) rather than this specific file. Either way,
  the one-sentence scope edit the acceptance criterion asks for doesn't have a "token-usage"
  sentence to replace in the file as it exists now — the AC should be reworded to state what
  scope note is actually needed (e.g., explicitly naming correctness bugs, if that isn't already
  clear enough from `spec.md:3`'s "Close all three").

### Implications for ticket 22

- Fix the acceptance-criteria path: `.seed/issues/harness/spec.md` → `.seed/issues/harness-hardening/spec.md`.
- Drop or soften the "token-usage optimization" framing claim in the AC — it doesn't match the
  current spec text; re-derive what (if anything) actually needs a one-sentence scope edit.
- Loosen "lint, typecheck and tests" in the prose to match the real step list (lint, issue
  frontmatter validation, skills contract check, test:scripts) — no typecheck step exists in this
  repo. Cosmetic, but a reader implementing this ticket who goes looking for a typecheck step will
  waste time.
- The core mechanism (claim 2 + claim 3) is solid: `/orchestrate`'s single-shared-worktree design
  is real and exact, and `.sessions.json`'s schema supports the proposed detection precisely as
  described. Session-id resolution is a solved, precedented problem (`resolveSessionId` +
  `payload.session_id`) — the new work is wiring that into `run-quality-gate.mjs`, which currently
  has none of it.
- Edge case the ticket misses: "no `closedAt`" is being used as a proxy for "live," but the store
  has no actual liveness signal beyond timestamps — a session that claimed a ticket and then
  crashed/was abandoned (never ran `seed:close`) looks identical to a genuinely in-progress foreign
  claim, and stays that way for up to 14 days (`PRUNE_AFTER_DAYS`, `seed-session.mjs:11,47-53`).
  Under the proposed detection, a single abandoned claim would silently downgrade every future
  failing gate run to a non-blocking warning for up to two weeks, for any session, on any ticket —
  worth at least a one-line acknowledgment in the ticket, even if the fix is deferred (e.g., "stale
  after N hours" is out of scope but should be flagged, not silently absent).

## Ticket 23 — seed:close never absorbs another agent's changes

### Claim 1: `stageAll` = `git add -A -- .` plus a short exclude list

**CONFIRMED**, exact implementation. `.seed/scripts/lib/seed-git.mjs:32-35`:

```js
export function stageAll(cwd, excludes = []) {
  const applicable = excludes.filter((filePath) => !isIgnored(cwd, filePath));
  git(['add', '-A', '--', '.', ...applicable.map((p) => `:(exclude)${p}`)], cwd);
}
```

It stages the entire tree via `git add -A -- .` and excludes only the paths passed in, using git's
`:(exclude)` pathspec magic, after filtering out any exclude that's already gitignored (comment at
`seed-git.mjs:27-31` explains why: naming an already-ignored path makes `git add` refuse the whole
command).

### Claim 2: `seed:close` calls `stageAll` and stages everything dirty, not just the ticket's own work

**CONFIRMED.** `package.json:25`: `"seed:close": "node .seed/scripts/seed-close.mjs"`. In
`.seed/scripts/seed-close.mjs`, the no-note path (the common case) calls
`stageAll(root, neverStage)` at line 116, where `neverStage` (line 91) is just
`[SESSION_STORE_PATH]` — i.e. `.seed/.sessions.json` is the _only_ thing ever excluded in the
common path. Every other modified or untracked file in the worktree — regardless of which ticket
or session touched it — gets staged and folded into the single closing commit.

### Claim 3: `--note-file` flag and the two-commit path

**CONFIRMED.** The flag is real: `.seed/scripts/lib/seed-close.mjs:9,27` (parsing),
`seed-close.mjs:62-66` (reading and validating the file), `--note-file` is the current name (the
old `--note`/`-n` flag was removed and now errors with a migration message,
`lib/seed-close.mjs:28-34`, because `npm run` truncates an argv value at its first newline,
silently dropping every paragraph past the first).

The two-commit path (`seed-close.mjs:101-114`, gated on `if (note)`): first `stageAll(root,
[...neverStage, ticket, INDEX_PATH])` — everything dirty _except_ the session store, the ticket
file, and the index — committed as the implementation commit if anything got staged; then
`stagePaths(root, [ticket, INDEX_PATH])` stages just the ticket file and index, committed
separately as the closure commit (`closureCommitSubject`, `lib/seed-close.mjs:69-71`). Both
commits still carry the same `Ticket:` trailer (`buildCommitMessage`, `seed-git.mjs:56-61`, called
at `seed-close.mjs:105,112`). So "two-commit path" means: work commit + closure-note commit, both
still built on the same unrestricted `stageAll` sweep for the "everything else" side — the note
path is not an escape from claim 2's problem, it inherits it identically.

### Claim 4: WORKFLOW.md calls the `Ticket:` trailer "the only link between a commit and its reason"

**CONFIRMED, verbatim.** `docs/WORKFLOW.md:11`: "...`seed:close` verifies it and writes the
commit, stamped with a `Ticket:` trailer — **the only link between a commit and its reason**."
(The decision-table entry at `WORKFLOW.md:210` restates the same idea in different words: "A
trailer, not a branch name... the `Ticket:` trailer survives in history, so `git log` can answer
'why does this code exist'.")

### Claim 5: "Blocked by: 22" — does 23 actually depend on 22?

**PLAUSIBLE, not ironclad.** The two tickets solve the problem at different granularities: 22 is
session/ticket-level ("is someone else mid-edit on some ticket right now?"), 23 needs file-level
resolution ("which specific dirty files belong to the ticket I'm closing?"). Neither
`.seed/.sessions.json` nor any other file in the repo tracks which paths a session or ticket
touched (grepped for `touchedFiles`/`filesTouched`/`editedFiles`/`sessionFiles` — no hits
anywhere). So 22's foreign-claim detector, even once built, does not by itself tell `seed:close`
which files to keep or drop.

The dependency is real only if 23 is scoped to the "refuse" branch and specifically wants to gate
the refusal on 22's pure "is there a live foreign claim" function (e.g., "refuse the close if a
live foreign claim exists and the tree is dirty beyond the ticket + index + session store") — in
which case 23 literally reuses 22's output and the `Blocked by` is correct. It would _not_ hold if
23 were scoped to the "stage only what touched" branch, since that needs new file-level tracking
infrastructure that 22 doesn't produce and isn't a superset of. Given the ticket's own text ("Both
are acceptable; pick one and say why in the commit") the dependency reads as intentional — steering
future scoping toward the refuse branch — but it's worth being explicit that the blocking
relationship depends on which branch gets picked, not vice versa.

### Also: is "stage only what touched" actually feasible?

**No reliable existing mechanism — the "refuse" branch is materially easier to build.**
`.seed/.sessions.json`'s only per-session state is `ticket`, `claimedAt`, `updatedAt`, `closedAt`
(§Ticket 22, claim 3) — no file list, no working-tree snapshot. Building "stage only what the
closing ticket touched" from scratch would need new tracking (e.g., a `PostToolUse` hook recording
every `Write`/`Edit` path per session — no such recording exists today anywhere in
`.claude/hooks/` or `.seed/scripts/`), plus a decision about what to do with files touched outside
any tool call (manual `git` operations, generated build output, etc.). By contrast, "refuse and
name the files it would have swept" needs only a `git status --porcelain`-style diff against the
known-safe exclude set already in `neverStage`/`stageAll`'s exclude list — that's a small, testable
pure function over `git status` output, no new tracking required. The ticket's own text already
prefers refuse as the safer default ("Refusing is the safer default if the touched-path set can't
be determined reliably") — this investigation confirms the touched-path set genuinely can't be
determined reliably today, which is a strong practical argument for scoping 23 to refuse-only
rather than leaving both branches open.

### Implications for ticket 23

- Scope toward the refuse branch: the stage-only-touched branch has no supporting infrastructure
  anywhere in the repo today and would be substantially more work (new per-session file tracking)
  than the ticket implies by presenting both as equally sized options.
- If refuse is the chosen branch, the "Blocked by: 22" dependency is legitimate — reuse 22's
  live-foreign-claim pure function as the refusal trigger rather than reinventing a second
  detector. Worth stating this explicitly in 23 once 22 lands, so the two hooks/scripts share one
  source of truth for "is someone else mid-edit," rather than each growing its own claim. The
  refuse condition should be "a live foreign claim exists AND the tree has dirty paths outside the
  always-excluded set," not merely "any dirty file exists" — otherwise the single-editor path
  (explicitly required to "stay exactly as fast and quiet as it is today") would regress by
  refusing on the agent's own legitimate leftover files.
- The two-commit (`--note-file`) path (claim 3) needs the same fix applied to its `stageAll` call
  at `seed-close.mjs:103`, not just the common-case call at line 116 — both currently share the
  identical unrestricted-except-`neverStage` behavior, and the ticket's third AC already calls this
  out.
