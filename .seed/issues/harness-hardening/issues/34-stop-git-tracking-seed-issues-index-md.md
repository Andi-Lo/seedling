---
Title: Stop git-tracking .seed/issues/INDEX.md
Status: ready-for-agent
Blocked by: none
---

## What to build

Stop tracking `.seed/issues/INDEX.md` in git so it can never again produce a merge
conflict, a bloated diff, or the specific gap where a script that shells out to git
internally bypasses the safety net that currently makes conflicts on this file cosmetic.
`seed-close.mjs` unconditionally stages `INDEX.md` into the `bookkeeping` tier of
`planStagedPaths` (`.seed/scripts/seed-close.mjs`), so nearly every ticket-close commit
touches it, and `merge=union` (`.gitattributes`) only makes a conflicting merge
"self-healing" because `.claude/hooks/regen-index-after-merge.mjs` regexes the literal
Bash command text for `/\bgit\s+(merge|pull|rebase)\b/` and regenerates the file
afterward. That hook fires only for a Claude-Code-driven Bash tool call whose command
text matches — not when a script issues the same git call as a subprocess, which is
exactly what the planned `sync-default-branch.mjs`
(`.seed/issues/worktree-sync/spec.md`, unimplemented) will do via `execFileSync`. That
path would silently commit a garbled/duplicated `union`-merged `INDEX.md` with nothing to
catch it.

This supersedes the `merge=union` reasoning in `.seed/issues/harness-hardening/spec.md`'s
Key Decisions ("`merge=union` over a custom merge driver") for this one file: untracking
removes the conflict surface `merge=union` was managing, rather than managing it better.
No conflict with the spec's scope otherwise — it has no `## Out of Scope` section, and
`.seed/issues/worktree-sync/spec.md`'s own Out of Scope ("Any change to `.seed/` tracker
state (`INDEX.md`, `.sessions.json`) — this feature never touches the tracker") is
consistent with this ticket: worktree-sync doesn't touch INDEX.md directly, it just runs
git operations that would touch a _tracked_ INDEX.md as a side effect.

Concretely:

- `git rm --cached .seed/issues/INDEX.md`; add it to `.gitignore`, alongside the existing
  `/.seed/ui/public/data.json` entry — the same "generated, never committed" precedent.
- Remove the `.seed/issues/INDEX.md merge=union` line and its comment from
  `.gitattributes`. Leave the `.seed/memory/*.jsonl merge=union` line and its comment
  untouched — a separate, unrelated concern (an append-only log, not a derived rollup).
- `seed-close.mjs`'s `bookkeeping`/`exclude` wiring (`.seed/scripts/seed-close.mjs`, both
  the plain-close and the `--note-file` split-commit branches) stops including
  `INDEX_PATH` in what gets staged or committed. It still calls `seed-index.mjs` to keep
  the local file current — generation is unchanged, only staging stops.
- Nothing about _how_ the file is generated changes: `seed-index.mjs` keeps writing it the
  same way; `seed-start.mjs`'s claim-time regen (with its `console.error` fallback) and
  `.claude/hooks/format-and-index.mjs`'s Write/Edit-triggered regen are untouched.
- Keep `.claude/hooks/regen-index-after-merge.mjs`, but reword its rationale comment: it
  no longer prevents a union-merge conflict from surviving into a commit (moot once the
  file can't be staged at all), but it still keeps the local file current right after an
  interactive merge/rebase/pull instead of waiting for the next ticket claim or edit. It
  still can't help the `sync-default-branch.mjs` `execFileSync` case — that's a structural
  limit of matching Bash command text, not something tracking status affects — so this is
  a residual freshness convenience, not a safety net.
- Accept two gaps rather than building machinery for them: a fresh clone/worktree has no
  `INDEX.md` until the next ticket claim or ticket-file edit regenerates it (no dedicated
  regen trigger is added for this), and the file is no longer browsable on GitHub's web UI
  (README.md's script table is the only doc reference; `npm run seed:ui` already covers
  seeing outstanding work independent of git tracking).

Approaches weighed:

- **Untrack entirely** (above) — the idea as given. Removes the conflict surface
  structurally. Cost: a one-time behavior change (a fresh clone/worktree has no
  `INDEX.md` until the first regen) and loss of GitHub browsability for the file.
- **Keep tracking, stop staging on every close** (loosen `seed-close.mjs` to stage
  `INDEX.md` only when its content actually changed, or batch its commits) — cheaper
  migration, keeps GitHub visibility, but only shrinks the conflict surface: a merge or
  rebase that touches ticket files on both sides still touches `INDEX.md`, still needs
  `merge=union` plus the same hook, and still has the same `execFileSync` blind spot.
- **A custom merge driver** — the alternative the spec already rejected, because it needs
  local git config registration that no checkout carries, reintroducing the
  silently-absent-until-the-worst-moment failure the spec exists to remove. Still not
  preferred here: untracking removes the need for a merge driver rather than building a
  better one.

Recommended: untrack entirely, per the idea as given — it's the only option that removes
the failure mode structurally instead of narrowing it.

## Acceptance criteria

- [ ] `.seed/issues/INDEX.md` is no longer tracked by git (`git rm --cached`) and is
      listed in `.gitignore`
- [ ] `.gitattributes`'s `.seed/issues/INDEX.md merge=union` line and its comment are
      removed; the `.seed/memory/*.jsonl merge=union` line and its comment are untouched
- [ ] `seed-close.mjs` never stages or commits `INDEX.md`, in neither the plain-close nor
      the `--note-file` split-commit branch, but still regenerates it via
      `seed-index.mjs` so the local file stays current
- [ ] `seed-start.mjs`'s claim-time regen and its `console.error` fallback warning are
      unchanged
- [ ] `.claude/hooks/format-and-index.mjs`'s Write/Edit-triggered regen is unchanged
- [ ] `.claude/hooks/regen-index-after-merge.mjs` is kept, with its rationale comment
      reworded from preventing a union-merge conflict from surviving into a commit to
      keeping the local file fresh right after an interactive merge/rebase/pull
- [ ] `.seed/scripts/lib/seed-ritual.test.mjs`'s integration tests that currently assert
      `INDEX.md` appears in a close commit's file list (at least "with a clean tree at
      claim time..." and "seed-close reports the paths it committed when it also swept in
      other work...") are updated to assert it's absent from every commit, while the
      existing assertion that its on-disk _content_ stays current ("seed-start claims the
      ticket...") is unchanged
- [ ] `docs/agents/issue-tracker.md`'s `.seed/issues/INDEX.md` section notes it's
      git-ignored, not committed
- [ ] `docs/WORKFLOW.md`'s `seed:close` flowchart and prose (currently "regenerate and
      stage the index" / "regenerate + stage INDEX.md" / "plus its own bookkeeping (the
      ticket file, `INDEX.md`)") are corrected to say it's regenerated but not staged
- [ ] `npm run test:scripts`, `npm run lint`, and `seed-validate-issues.mjs` stay green
