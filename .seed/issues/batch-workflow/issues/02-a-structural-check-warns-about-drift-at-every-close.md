---
Title: A structural check warns about drift at every close
Status: ready-for-agent
Blocked by: none
---

## What to build

The structural check. Delivers user stories 22–26 and 57, as the spec's Implementation Decisions
"Structural check", "`document-architecture`", and "Manifest" describe them. Tested at seam 2, the
check's command line in scratch repositories.

Not in the spec: the check's configuration follows the comment-ratio configuration's shape, so
`seed-bundle` ticket 02 can move both into Consumer config the same way.

## Acceptance criteria

- [ ] The check warns for each folder holding more files than its limit (default 7) among files the branch added since its merge-base, and for each new top-level folder.
- [ ] Per-folder limits and exempt globs come from a `config`-class configuration file registered in the manifest.
- [ ] `seed:close` runs the check and prints its warnings without refusing the close.
- [ ] Tests cover a folder under the limit, over the limit, an override, an exemption, and a new top-level folder.
- [ ] `document-architecture` produces a structural-conventions section that points at the configuration for the numbers.
- [ ] `npm run lint` and `npm run test:scripts` pass.
