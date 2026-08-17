---
Title: Add seed-check-ticket.mjs to detect AC/status mismatches
Status: done
Blocked by: none
---

## What to build

A standalone script, `node .seed/scripts/seed-check-ticket.mjs <path>`, that reports whether a ticket's `Status:` is consistent with its `## Acceptance criteria` checkboxes — the deterministic building block the hook in a later ticket will call. Follow the conventions already used by `.seed/scripts/seed-validate-issues.mjs` (plain-text output, non-zero exit on problems, reuse `.seed/scripts/lib/seed-tracker.mjs` for frontmatter parsing where it helps). See [spec.md](../spec.md) for the full design rationale.

Run it by hand against `.seed/issues/dist-distribution/issues/07-update-readme-and-docs-for-the-new-bootstrap-update-flows.md` (already `Status: done` with every AC box unchecked) to see the warning fire, and against a well-formed ticket to see it pass.

## Acceptance criteria

- [x] `node .seed/scripts/seed-check-ticket.mjs <path>` prints the ticket's `Status:` value and its `checked/total` AC checkbox count
- [x] Exits non-zero with a warning naming both facts when `Status:` is `done` or `resolved` and at least one AC box is unchecked
- [x] Exits 0 for `wontfix`/`superseded` regardless of AC checkbox state
- [x] Exits 0 (no-op) for tickets with no `## Acceptance criteria` section (wayfinder-shaped tickets use `## Answer` instead — see `docs/agents/issue-tracker.md`)
- [x] Covered by a test file following the existing pattern (e.g. `.seed/scripts/lib/seed-new-issue.test.mjs`), run via `npm run test:scripts`
- [x] `npm run format` and `npm run lint` pass
