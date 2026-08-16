---
Title: End-to-end git-URL install verification
Status: ready-for-agent
Blocked by: 04
---

## What to build

Prove the whole pipeline works end to end, not just its individual pieces: tag a real seedling release, install it as a git-URL dependency in a scratch consumer repo, and confirm the full chain — `prepare` builds `dist/` on install, `npx seedling apply` succeeds on a first run, and a second `apply` run after locally editing one seedling-owned file correctly skips it and reports it — behaves as designed. This is a verification exercise (a runbook plus its recorded results), not a new library module. See [spec.md](../spec.md) and [ADR 0001](../../../../docs/adr/0001-distribution-via-git-url-dependency.md).

## Acceptance criteria

- [ ] A tagged seedling release exists and a scratch consumer repo depends on it via `"seedling": "github:<owner>/seedling#<tag>"`
- [ ] `npm install` in the scratch repo triggers `prepare`, producing a `dist/` inside the installed dependency matching the manifest
- [ ] `npx seedling apply` on the scratch repo's first run creates every expected file and writes `.seedling-version`
- [ ] Locally editing one seedling-owned file in the scratch repo, then re-running `npx seedling apply`, leaves that file untouched and lists it in the skip report; every other file updates normally
- [ ] The verification steps and their results are written down (e.g. in this ticket's Comments) so the flow can be re-run as a regression check later

## Blocked by

- 04 — Apply script - update flow (skip-and-report + package.json merge)
