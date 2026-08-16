---
Title: Rename package to seedling
Status: done
Blocked by: none
---

## What to build

Rename this repo's own `package.json` identity from `ai-starter` to `seedling`, so a consuming project's dependency entry reads `"seedling": "github:<owner>/seedling#<tag>"` instead of the mismatched `"ai-starter": "github:..."`. See [spec.md](../spec.md) and [ADR 0001](../../../../docs/adr/0001-distribution-via-git-url-dependency.md).

## Acceptance criteria

- [ ] `package.json`'s `name` field is `seedling`
- [ ] No other identity fields (`private`, etc.) change
- [ ] `npm run format`, `npm run lint`, and `npm run test:scripts` still pass

## Blocked by

None — can start immediately
