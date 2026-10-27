---
Title: Seedling documents its v5 layout conventions in ARCHITECTURE.md
Status: ready-for-agent
Blocked by: none
---

## What to build

Seedling has no `ARCHITECTURE.md`, so a Batch review's Architecture axis judges only the spec's Placement and the structural check. The seed-bundle Batch moves almost every file, which is exactly when that axis needs conventions to check against.

Run `document-architecture` on seedling and write the conventions for the target layout that [ADR 0010](../../../../docs/adr/0010-seedling-writes-only-paths-it-owns.md) and [ADR 0011](../../../../docs/adr/0011-the-workflow-ships-as-one-seed-skill-bundle.md) decide, not for today's v4 layout:

- the Seed bundle and how it groups its router, references, scripts, and Harness docs;
- the consumer paths seedling creates once and never writes again;
- seedling's maintainer-only tooling and tests, which never ship.

A short transition note says that v4 paths stay until #07 closes and that new files go where the v5 conventions put them. Structural Conventions point at the structural check's configuration for the numbers. The file links `CONTEXT.md` and the ADRs rather than repeating them.

#04 later maintains this file as part of moving `document-architecture` into the bundle.

## Acceptance criteria

- [ ] `ARCHITECTURE.md` at the repository root describes the v5 layout as ADR 0010 and ADR 0011 decide it, with a structural-conventions section for each area.
- [ ] Its Structural Conventions section points at the structural check's configuration for the limits and exemptions.
- [ ] A transition note covers the v4 paths that remain until #07.
- [ ] It links `CONTEXT.md` and the ADRs instead of restating them.
- [ ] `npm run lint` and `npm run test:scripts` pass.
