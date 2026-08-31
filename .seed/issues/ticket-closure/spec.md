---
State: effort
---

## What to build

Two related gaps in the `/implement` workflow let tickets drift: agents finish work and never flip the ticket's `Status:` to `done`, and/or they flip it to `done` without checking the `## Acceptance criteria` boxes it claims are satisfied. Add a deterministic script plus a `PostToolUse` hook that blocks the mechanical version of the second failure, and make ticket closure an explicit, concrete step in `/implement` rather than an implied one — informed by, but not delegated to, `/code-review`'s existing Spec axis.

## Background

Evidence the drift already happens in this repo: `.seed/issues/dist-distribution/issues/07-update-readme-and-docs-for-the-new-bootstrap-update-flows.md` (and several sibling tickets in `dist-distribution` and `scaffold-alignment`) carry `Status: done` while every `## Acceptance criteria` box is still `- [ ]` unchecked. Nothing in the current tracker tooling (`docs/agents/issue-tracker.md`, `.claude/settings.json` hooks) catches this — `seed-validate-issues.mjs` only checks frontmatter shape, not consistency between `Status:` and the AC checkboxes.

Reached via a `/grill-me` session on 2026-08-17. Key decisions and the reasoning behind them:

- **Ticket binding isn't a blocker.** A specific ticket file path becomes known mid-session even in a cold start (agent greps by feature slug) — a hook can anchor on "the file this Edit just touched," no session-wide ticket-tracking needed.
- **Split the two failure modes, fix them differently.** "Closed carelessly" (AC unchecked) is a pure text-matching problem a hook can catch with zero LLM cost. "Never closed at all" (Status never touched) can't be told apart from "this ticket was legitimately just consulted for context" without much more session-state tracking than is worth building — so that one stays prose-only.
- **Considered and rejected: Stop hook calling headless `claude -p` to force the semantic Spec-axis review to run.** Would give hard, un-skippable enforcement of "boxes were genuinely verified, not just ticked," matching how `Stop` already hard-blocks on lint/test failures. Rejected on cost/complexity grounds (an LLM call on every `Stop` event, plus risk of the hook looping forever on a "partial" verdict with no clear resolution path). Landed on script (mechanical, hard-enforced) + prose (semantic, soft-enforced) instead.
- **`code-review` stays report-only.** Its Spec axis already does the semantic check this needs (reads the originating spec, reports missing/partial/wrong requirements) — but it should keep just reporting, not gain new file-write responsibility. `/implement` reads that report and does the actual box-checking/status-setting itself, informed by it.
- **Existing 6+ drifted tickets are left alone.** Retroactively re-verifying old diffs against old AC lists is a bigger, separate chunk of work; this feature only guards new drift going forward.

## Design

### 1. `.seed/scripts/seed-check-ticket.mjs <path>`

New deterministic script, same conventions as `seed-validate-issues.mjs` (plain-text output, non-zero exit on problems, reuse `lib/seed-tracker.mjs` where it helps parse frontmatter).

- Reads the ticket file's `Status:` value and, if a `## Acceptance criteria` section exists, counts checked (`- [x]`) vs. total AC boxes.
- If the file has **no** `## Acceptance criteria` section (wayfinder-shaped tickets use `## Answer` instead, per `docs/agents/issue-tracker.md`'s Wayfinding section), the check is a no-op — nothing to verify structurally.
- Warns (non-zero exit, message naming both facts — current `Status:` value and the `checked/total` AC count) only when `Status:` is `done` or `resolved` **and** at least one AC box is unchecked. `wontfix` and `superseded` are exempt — both legitimately carry unmet AC (abandoned or replaced work).
- Usable two ways: (a) called by the hook below, (b) callable ad hoc by `/implement` or a `/code-review` sub-agent to get the current state cheaply before deciding what to do.

### 2. `PostToolUse` hook on `Write|Edit` (new entry in `.claude/settings.json`, alongside the existing ones)

Fires only when **this specific edit** is the one introducing a `Status: done` or `Status: resolved` line into a `.seed/issues/*/issues/*.md` file — not on unrelated edits to a file that happens to already be in a drifted state (avoids nagging on incidental touches to the 6 pre-existing drifted tickets). Detect via the edit's own new content (`tool_input.new_string` for `Edit`, full content for `Write`), matching how the existing `.env`-block `PreToolUse` hook already inspects `tool_input`.

On match, runs `seed-check-ticket.mjs` against the resulting file. If it warns, returns `{"decision": "block", "reason": "<script output>"}` — same-turn feedback, same pattern the `Stop` gate already uses for lint/test failures. Can't undo the edit already on disk (`PostToolUse` isn't preventive), but forces the agent to address it before the turn can be considered finished.

### 3. `/implement`'s `SKILL.md` — concrete close-out step

Replace the current vague ending ("Once done, use `/code-review` to review the work. Commit your work to the current branch.") with an explicit sequence naming the ticket file:

1. Run `/code-review` with the ticket file itself as the spec source (its `## What to build` / `## Acceptance criteria` body).
2. Read the Spec axis's findings — which requirements it says are met, missing, or wrong.
3. Check off only the AC boxes the report confirms are genuinely satisfied; leave the rest unchecked.
4. Set `Status: done` only if every AC box ends up checked. Otherwise leave `Status:` at its prior non-terminal value and append a note under `## Comments` listing what's still missing.
5. Commit.

This is the piece that guards the "never closes at all" failure — closure becomes a named, concrete last step instead of an implied one.

Note: `/code-review`'s "pin the fixed point" step normally asks the user for a diff range interactively; invoked programmatically from `/implement` inside a worktree-per-ticket setup (this repo's convention — see the `ticket-closure-acceptance-criteria-*` worktree this spec itself was written in), the fixed point should default to the branch's merge-base with the trunk branch rather than prompting.

### 4. Docs

Add the new `PostToolUse` gate to `docs/agents/quality-gate-hooks.md`, in the same style as the existing `PostToolUse`/`Stop` entries there.

## Out of scope

- Retroactively fixing the ~6 already-drifted tickets.
- Hard/un-skippable enforcement of the semantic AC-verification step (headless-`claude`-in-hook approach) — noted above as considered and rejected for now; revisit if drift keeps happening despite this design.
- A Stop-hook nudge for "ticket file was read/touched this session but Status never changed" — judged not worth the false-positive risk (legitimate reasons to read a ticket without closing it, e.g. checking `Blocked by`) given the prose fix in Design §3.
