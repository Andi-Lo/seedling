---
Title: implement works a Batch and orchestrate retires
Status: ready-for-agent
Blocked by: #01, #03
---

## What to build

`/implement` works a Batch, and `/orchestrate` goes. Delivers user stories 1–14, 33–45, 55–56, 58,
and 61, as the spec's Implementation Decisions describe them: "Batch invocation", "Start gate",
"Stop conditions replace the human-only rules", "Re-planning", "Delegation", "Landing",
"`/orchestrate` retires", "`/to-spec`", "`/to-tickets`", and "Docs" (the workflow doc and router
half). Tested at seam 3, the Skill-text contracts.

Not in the spec: `/orchestrate`'s progress markers (▶️ ✅ ⚠️ 🛑 🔎 🏁) and its stop-with-a-recommendation
form move into `/implement` unchanged. `/implement` runs the review from #03 with the
`architecture` argument always set. The Batch cannot land while a blocking finding or a structural
warning from #02 stands.

## Acceptance criteria

- [ ] `/implement` accepts a spec path, Issue paths, or `#N` numbers and works them in dependency order; a single Issue is a Batch of one.
- [ ] The start gate shows the Issue order, the area and interface with the applicable conventions, the stop conditions, and the land choice defaulting to no.
- [ ] `/implement` no longer asks whether to hand over to review; it runs the Batch review once before landing.
- [ ] The stop conditions name a file outside the spec's area and a change to the interface or seams beyond the spec; a new module inside the area is not a stop.
- [ ] The in-scope re-planning rule, the delegation rule, and the landing rule are stated in `/implement`.
- [ ] `/orchestrate` and its planning reference are deleted, listed as retired in the manifest, and no live Skill or doc mentions `/orchestrate`.
- [ ] `/to-spec`'s Placement asks only for area, interface, and conventions followed; `/to-tickets` writes Issues that name their slice and spec sections.
- [ ] The router and the workflow doc describe Batches, the start gate, and one review per Batch, and no longer tell the reader to `/clear` between Issues.
- [ ] Text-contract tests pin each rule above in its section.
- [ ] `npm run skills:sync`, `npm run lint`, and `npm run test:scripts` pass.
