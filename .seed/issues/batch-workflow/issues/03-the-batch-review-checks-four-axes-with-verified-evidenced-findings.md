---
Title: The Batch review checks four axes with verified, evidenced findings
Status: ready-for-agent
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

- [ ] `code-review` runs Correctness, Spec, Standards, and Architecture in one pass, and reports each axis separately.
- [ ] Every finding is labelled blocking or advisory; a blocking finding carries its evidence of the kind its axis requires.
- [ ] Each Spec and Architecture blocking candidate is challenged by one refuting skeptic before it is reported as blocking.
- [ ] The Architecture axis reads `ARCHITECTURE.md`'s conventions, the Built sections, and the structural check's warnings, and reports every unresolved warning as blocking.
- [ ] Review subagent prompts point at `codebase-design` and `code-comments` instead of pasting them.
- [ ] Code-comment findings stay blocking.
- [ ] The `tdd` Skill gains guidance on when property-based tests fit (parsers, frontmatter, invariants).
- [ ] Text-contract tests pin the four axes, the two severities, and the evidence rule in their sections.
- [ ] `npm run skills:sync`, `npm run lint`, and `npm run test:scripts` pass.
