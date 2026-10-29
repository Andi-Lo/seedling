---
Title: The Spec axis checks scope, every rule names its failure, and the riskiest ticket goes first
Status: ready-for-agent
Blocked by: none
---

## What to build

Three pieces of the lean-pipeline spec, taken on their own: D9, D11, and the ordering sentence of
D6. The rest of the spec stays in triage, and this ticket changes nothing else in the review.

**The Spec axis checks scope (D9, diverging).** D9 asks for an advisory fifth axis. The question
lives inside the Spec axis instead, because the Spec sub-agent already reads the spec, and an
advisory-only axis would produce findings nobody acts on. `reference/review.md` gains a
`## Scope check` section that the Spec sub-agent applies:

> **Scope: does the diff build more than the Problem needs (features, options, abstractions,
> modules)?**

- The sub-agent reads the spec's `## Problem` for the need and does not take its Decisions as
  settled. Code shape (function length, nesting, branch count) belongs to lint and the Standards
  smell baseline, so the check skips it.
- A finding names the part that could go, the Decision it challenges (`D<n>`, or "none" when
  nothing in the spec asks for the code), and a proposal: the smaller version, sketched, with what
  it gives up.
- **Advisory** when the finding challenges a Decision: the user made that call.
- **Blocking** when no Decision or requirement asks for the code and the proposal, applied in a
  throwaway copy and never in the working tree, shows all three of:
  1. The tests that existed at the merge-base, plus the tests for quoted requirements, pass
     unchanged. A test written only for the extra code does not count, so it cannot shield that
     code. Tests are never the part that goes.
  2. Every need quoted from the Problem is still met.
  3. Validation at system boundaries stays.

  A blocking scope finding goes to the skeptic in step 6.

- The check reports nothing when the diff is already the smallest version that meets the need.

The Spec brief in step 5 gains item (d) pointing at the check, and the Severity section's Spec
evidence names the scope proposal. Architecture and Standards keep their current severities, and
Architecture blocking candidates keep their skeptic.

**Every rule names its failure (D11).** `docs/writing.md` gains a `## Rules cite their failure`
section. A workflow rule carries a `Failure:` clause beside it: what went wrong, concretely enough
to reproduce, pointing at the record when one exists (a commit, a ticket, a memory entry). On each
model upgrade, list the rules, starting with those that have no clause; try to reproduce each
failure with the new model; delete a rule whose failure no longer happens and say so in the
commit message; keep the rest, adding the date and model to the clause. Three rules in
`docs/instructions.md` get their clauses (regenerate `.claude/rules/seedling.md` with
`seed.mjs rules`):

- The findings question: _Failure:_ a size test ("small enough to just fix?") gave five different
  answers to five similar findings.
- Prose for today's reader: _Failure:_ docs written during a change narrated that change
  ("replacing the old version"), which reads as noise to a reader with no old version.
- The code-comment rule: _Failure:_ a 13-line comment justified one constant (the
  comment-ratio-gate spec).

**The riskiest ticket goes first (D6, the ordering sentence only).** `reference/tickets.md` puts
the riskiest ticket first in the breakdown: the one most likely to change the spec. Among tickets
with no edge between them, the riskiest gets the lower number. Tickets are still written in full
when cut; rolling ticket bodies (D6's other sentences) and the living spec (D7) stay in triage.

## Acceptance criteria

- [ ] `reference/review.md` has a `## Scope check` section with the question, the three-part finding, and the advisory and blocking rules; the step-5 Spec brief and the Severity section point at it.
- [ ] A blocking scope proposal runs against the merge-base tests plus the tests for quoted requirements, so a test written for the extra code cannot shield it.
- [ ] Architecture and Standards findings keep their current severities, and an Architecture blocking candidate still meets the skeptic.
- [ ] A presence test pins the scope check's three blocking conditions and its advisory rule for a challenged Decision.
- [ ] `docs/writing.md` has the `## Rules cite their failure` section with the model-upgrade check.
- [ ] The findings question, the today's-reader rule, and the code-comment rule in `docs/instructions.md` each carry a `Failure:` clause, and `.claude/rules/seedling.md` is regenerated from it.
- [ ] `reference/tickets.md` puts the riskiest ticket first.
- [ ] `npm run lint` and `npm run test:scripts` pass.
