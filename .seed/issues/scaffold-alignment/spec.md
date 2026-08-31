---
State: effort
---

## What to build

Align the `Status:` vocabulary and ticket-creation path used by `wayfinder` (decision tickets) with the one used by `to-tickets`/`triage` (build tickets), so both skills produce tickets `seed-validate-issues.mjs` and the tracker hooks handle identically, and neither skill's tickets can accidentally bypass the scaffolding script.

## Background

`docs/agents/triage-labels.md` already unifies the label vocabulary in one `VALID_STATUSES` enum, but two gaps surfaced from a grilling session:

- `wayfinder`'s doc never specified what `Status:` a freshly-charted, unclaimed ticket should carry (only `claimed`/`resolved` were documented). Resolved: `needs-triage` for HITL types (`grilling`, `prototype`, `task`), `ready-for-agent` for AFK types (`research`). Already applied to `docs/agents/issue-tracker.md`.
- `.seed/scripts/seed-new-issue.mjs` only knows the `to-tickets` ticket body shape (`## What to build` / `## Acceptance criteria`). The existing branding-effort wayfinder tickets were hand-authored via `Write`, bypassing the script — meaning nothing guarantees a hand-authored ticket's frontmatter is well-formed.

See `.seed/issues/branding/issues/01-naming-vocabulary-for-the-scratch-rename.md` and `docs/agents/issue-tracker.md`'s "Wayfinding operations" section for prior context.
