---
Title: implement works a Batch and orchestrate retires
Status: done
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

- [x] `/implement` accepts a spec path, Issue paths, or `#N` numbers and works them in dependency order; a single Issue is a Batch of one.
- [x] The start gate shows the Issue order, the area and interface with the applicable conventions, the stop conditions, and the land choice defaulting to no.
- [x] `/implement` no longer asks whether to hand over to review; it runs the Batch review once before landing.
- [x] The stop conditions name a file outside the spec's area and a change to the interface or seams beyond the spec; a new module inside the area is not a stop.
- [x] The in-scope re-planning rule, the delegation rule, and the landing rule are stated in `/implement`.
- [x] `/orchestrate` and its planning reference are deleted, listed as retired in the manifest, and no live Skill or doc mentions `/orchestrate`.
- [x] `/to-spec`'s Placement asks only for area, interface, and conventions followed; `/to-tickets` writes Issues that name their slice and spec sections.
- [x] The router and the workflow doc describe Batches, the start gate, and one review per Batch, and no longer tell the reader to `/clear` between Issues.
- [x] Text-contract tests pin each rule above in its section.
- [x] `npm run skills:sync`, `npm run lint`, and `npm run test:scripts` pass.

## Built

- `skills/implement/SKILL.md` — rewritten in place. Sections: Invocation, Read once, The start gate, Each Issue, Stop conditions, Re-planning, Delegation, The Batch review, Landing, The end report. Absorbs `/orchestrate`'s progress markers (▶️ ✅ ⚠️ 🛑 🔎 🏁) and its stop-with-a-recommendation form. Still `disable-model-invocation`.
- `skills/orchestrate/` — deleted. Its two shipped paths join `RETIRED` in `scripts/lib/dist-manifest.mjs` as `harness`.
- `scripts/lib/implement-batch-presence.test.mjs` — text-contract test (seam 3), a sibling of `batch-review-presence.test.mjs`; `exclude`-tier in the manifest, and listed in `SCRIPTS_LIB_EXCLUDES` (`consumer-test-suite.mjs`) because it reads seedling's own docs. `batch-review-presence.test.mjs` from #03 joins that list too. It passed there only by luck.
- Story 32: `/fix` was already made agent-invocable in `cc58a4c`. `/implement` routes blocking review findings through it.
- `/to-spec` Placement asks for Area, Interface, and Conventions it follows. `/to-tickets` templates name the slice and spec sections and add only what the spec omits.
- Placement decision: `skills/explore-spec/references/spec-template.md` and its step 5 carry the same Placement change, because a second template with Home would undo story 55 for every explored spec. The test pins both templates.
- Docs: `ask-matt` and `WORKFLOW.md` describe a Batch, the start gate, and one review per Batch. `WORKFLOW.md` replaces its `/orchestrate` section with "The start gate" and its "PR now, or keep going?" passage with "One review per Batch, then land". `issue-tracker.md`, `quality-gate-hooks.md`, `README.md`, and the comments in `seed-tracker.mjs`, `.claude/hooks/subagent-start.mjs`, and `.claude/hooks/lib/install-dependencies.mjs` no longer name `/orchestrate` (hook comments agreed at the start gate).
- Placement decision: a long Batch resumes by re-invoking `/implement` with the same arguments in a fresh session on the same worktree. It needs no state beyond the Built sections and ticket statuses.
