---
Title: The Batch review checks four axes with verified, evidenced findings
Status: done
Blocked by: #02
---

## What to build

The review a Batch runs once before its PR. Delivers user stories 27–32 and the spec's
Implementation Decision "One review per Batch". Tested at seam 3, the Skill-text contracts.

## Divergence from the spec

The spec has three axes and fixes every in-scope finding. ADR 0012's dated note (2026-10-27),
written after the spec, replaces that: a fourth **Correctness** axis hunts bugs; findings are
**blocking** (they stop the landing, need evidence — a failing test for Correctness, the quoted
requirement for Spec, the broken convention for Architecture, the broken rule for Standards) or
**advisory** (listed only). One skeptic challenges each Spec and Architecture blocking candidate; a
Correctness reproducer needs none. Review subagents get pointers to `codebase-design` and
`code-comments` instead of their pasted text. The `tdd` Skill's test-quality content gains a
property-based-testing section. This ticket builds the note's version.

## Acceptance criteria

- [x] `code-review` runs Correctness, Spec, Standards, and Architecture in one pass, and reports each axis separately.
- [x] Every finding is labelled blocking or advisory; a blocking finding carries its evidence of the kind its axis requires.
- [x] Each Spec and Architecture blocking candidate is challenged by one refuting skeptic before it is reported as blocking.
- [x] The Architecture axis reads `ARCHITECTURE.md`'s conventions, the Built sections, and the structural check's warnings, and reports every unresolved warning as blocking.
- [x] Review subagent prompts point at `codebase-design` and `code-comments` instead of pasting them.
- [x] Code-comment findings stay blocking.
- [x] The `tdd` Skill gains guidance on when property-based tests fit (parsers, frontmatter, invariants).
- [x] Text-contract tests pin the four axes, the two severities, and the evidence rule in their sections.
- [x] `npm run skills:sync`, `npm run lint`, and `npm run test:scripts` pass.

## Built

- `skills/code-review/SKILL.md` — rewritten in place. New sections `## Axes` and `## Severity`; process steps 5 (spawn, with pointers instead of pasted skills), 6 (one refuting skeptic per Spec or Architecture blocking candidate), and 7 (aggregate per axis, blocking first). The smell baseline stays and is always advisory; code-comments findings are always blocking.
- `skills/code-review/references/correctness-axis.md` — Skill reference, beside `architecture-axis.md`; the Correctness brief.
- `skills/code-review/references/architecture-axis.md` — rewritten: reads `npm run seed:check-structure`, `ARCHITECTURE.md`, the spec's Placement and Seams, and the Built sections. Every unresolved structural warning is blocking.
- `skills/tdd/tests.md` — gains `## Property-based tests`.
- `scripts/lib/batch-review-presence.test.mjs` — text-contract test (seam 3), a sibling of `tracker-batch-rules-presence.test.mjs`; `exclude`-tier in the manifest for the same maintainer-side reason.
- Interface: `/code-review <fixed-point> [architecture]` keeps its call shape. A Batch always passes `architecture` (wired in #04).
- Placement decision: a Correctness reproducer is an uncommitted `*.reproducer.test.*` file beside the code it exercises, so `/fix` adopts it as its failing test. Until `/fix` runs, it keeps `test:scripts` red, which is intended: the bug is real.
- Placement decision: a skeptic that refutes a blocking candidate demotes it to advisory with the skeptic's reason, rather than dropping it.
- Placement decision: with no `ARCHITECTURE.md` and no Placement section (this repo has no `ARCHITECTURE.md`), the Architecture axis judges only the structural check and the Built sections, and says so.
