---
Title: The workflow skills become the seed router and references
Status: ready-for-agent
Blocked by: #01
---

## What to build

The workflow's Skills become one Skill, `/seed <command>`, in the **Seed bundle**. The bundle's
`SKILL.md` is the router: it states the shared conventions once (tracker paths, the `Status:`
vocabulary, the start/close ritual), lists the command table, and routes. With no argument it
shows the flow map from today's `ask-matt`; `help <question>` answers command-selection
questions. Its description names the model-invoked job of `remember`.

Each command — `help`, `grill`, `explore`, `research`, `prototype`, `handoff`, `spec`, `tickets`,
`triage`, `implement`, `fix`, `review`, `remember`, `spike`, `explain`, `architecture` — gets
one reference file carried over from today's Skill. `orchestrate` is not among them: by the time
this ticket runs, `batch-workflow` has folded it into `implement` and added `spike`
([ADR 0012](../../../../docs/adr/0012-work-and-review-per-batch-not-per-ticket.md)), so `implement`
arrives batch-aware and `spike` moves like any other command. The methods — `grilling`, `domain-modeling`,
`codebase-design`, `testing`, `diagnosing-bugs`, `code-comments`, `clean-english`,
`document-architecture` — become references the commands load. Cross-references move from
`/<skill>` to `/seed <command>`, and tracker invocations move to the bundle's entry point.

`tdd` becomes `testing`: it keeps the test-quality content (good tests, seams, the anti-patterns)
and drops the red-green ritual. `implement` stops requiring `/tdd`; `implement`, `fix`, and
`review` load `testing`; `fix` keeps reproducing the bug with a failing test first.

`wayfinder` and the Skills leaving seedling (`mcp-builder`, `create-readme`, `security-audit`,
`skill-reviewer-and-enhancer`, `write-a-skill`, `writing-for-agents`, `clean-code`, `grill-me`,
`teach`, `to-questionnaire`, `wizard`, `pr-summary`, `resolving-merge-conflicts`) are deleted, as
are `skills/`, the `.claude/skills/` mirror of it, the mirror's generator, and its test.

The bundle contract check (the spec's seam 3) replaces the skills contract check in the Stop gate.

## Acceptance criteria

- [ ] `/seed` with no argument shows the flow map, and `/seed help <question>` routes to a command.
- [ ] Every command in the router's table has exactly one reference file, and every reference file is listed.
- [ ] No reference mentions a Skill by its old `/<skill>` name or calls a tracker script by its v4 path.
- [ ] `testing` carries the test-quality content without the red-green ritual; `implement`, `fix`, and `review` load it; `fix` still reproduces first.
- [ ] The bundle's description names `remember`'s job.
- [ ] `skills/`, the departing Skills, `wayfinder`, the mirror, its generator, and its test are gone; `.claude/skills/` holds only `seed/`.
- [ ] The bundle contract check runs in the Stop gate and fails on a missing reference and on a dead internal link (tested with small broken bundles).
- [ ] The v4 manifest and its coverage tests stay green: paths this ticket moves leave the manifest, which #07 deletes.
- [ ] `npm run lint` and `npm run test:scripts` pass.
