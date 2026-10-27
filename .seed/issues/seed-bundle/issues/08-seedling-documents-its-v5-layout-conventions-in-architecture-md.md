---
Title: Seedling documents its v5 layout conventions in ARCHITECTURE.md
Status: done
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

- [x] `ARCHITECTURE.md` at the repository root describes the v5 layout as ADR 0010 and ADR 0011 decide it, with a structural-conventions section for each area.
- [x] Its Structural Conventions section points at the structural check's configuration for the limits and exemptions.
- [x] A transition note covers the v4 paths that remain until #07.
- [x] It links `CONTEXT.md` and the ADRs instead of restating them.
- [x] `npm run lint` and `npm run test:scripts` pass.

## Built

- `ARCHITECTURE.md` — repository root, beside `CONTEXT.md`, which the Issue names; `document-architecture`'s template, reading path first. It describes the v5 layout from ADR 0010 and ADR 0011, with a Structural Conventions table for each area: the Seed bundle, consumer paths, and maintainer-only material. The tables point at `.seed/scripts/lib/seed-structure-config.mjs` for limits and exemptions, and Key Decisions links ADRs 0004, 0007, 0010, 0011 and 0012. A Transition note lists the v4 paths that stay until #07 and says where a new file goes meanwhile.
- `README.md` — its Documentation list links `ARCHITECTURE.md`, as `document-architecture`'s Maintenance section asks.
- No entry point or seam: a document read by the Batch review's Architecture axis and maintained by #04.
- Placement decision: the installer is described by role ("exposes `sync` and `migrate` through the `bin/` entry") without a folder name. The spec places it "beside `bin/`", but #05 has `npm pack` list only `bin/`, the bundle, and `package.json`. Naming a folder would settle that for #05, so it went to the end report as a finding instead.
- Placement decision: `reference/` stays flat by ADR 0011's "one file per command". The conventions say it needs a reasoned exemption once it passes the limit, and leave adding that to the Issue that adds the files (#03).
- Placement decision: the bundle's `scripts/` features (`tracker/`, `memory/`, `gate/`, `hooks/`, `ui/`) come from the seed-bundle spec's Placement. The "group by sub-concern past the limit" rule comes from the batch-workflow spec's `document-architecture` decision.
