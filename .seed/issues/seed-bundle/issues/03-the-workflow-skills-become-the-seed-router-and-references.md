---
Title: The workflow skills become the seed router and references
Status: done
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

- [x] `/seed` with no argument shows the flow map, and `/seed help <question>` routes to a command.
- [x] Every command in the router's table has exactly one reference file, and every reference file is listed.
- [x] No reference mentions a Skill by its old `/<skill>` name or calls a tracker script by its v4 path.
- [x] `testing` carries the test-quality content without the red-green ritual; `implement`, `fix`, and `review` load it; `fix` still reproduces first.
- [x] The bundle's description names `remember`'s job.
- [x] `skills/`, the departing Skills, `wayfinder`, the mirror, its generator, and its test are gone; `.claude/skills/` holds only `seed/`.
- [x] The bundle contract check runs in the Stop gate and fails on a missing reference and on a dead internal link (tested with small broken bundles).
- [x] The v4 manifest and its coverage tests stay green: paths this ticket moves leave the manifest, which #07 deletes.
- [x] `npm run lint` and `npm run test:scripts` pass.

## Built

- `.claude/skills/seed/SKILL.md` is the router:
  - Its description names `/seed <command>` and the remember command's unprompted job.
  - It lists the 16 commands and the 8 methods in two tables and states the shorthand `seed.mjs <command>`.
  - It carries the shared tracker conventions: the paths, the `Status:` vocabulary, `new-issue`, and the start/close ritual.
  - With no argument it shows the flow map in `reference/help.md`.
- `reference/` (flat, one file per command or method, per `ARCHITECTURE.md`) holds 24 files. Each is the old Skill's `SKILL.md` body with its supporting files appended as demoted sections: `PHASE-BOUNDARIES`, the format docs, templates, axis references, `hitl-loop.template.sh` as a fenced block. Links between those files became in-page anchors, so no command needs a second file. `.seed/config.json` exempts the folder with the convention's reason, and repeats the default `.seed/issues/**` exemption because a config section's array replaces its default.
- Cross-references: `/<command skill>` became `/seed <command>`; a method became a link such as `[testing](testing.md)`; `skills/<x>/SKILL.md` paths became reference links; and `npm run seed:<x>` became `seed.mjs <x>`.
  - `help.md` was rewritten by hand: the departing Skills (`grill-me`, `wayfinder`, `resolving-merge-conflicts`, `to-questionnaire`, `wizard`, `teach`, `writing-for-agents`) are out of the flow map, and the appended tree is renamed "The phase-boundary tree" so its anchor no longer collides with "Phase boundaries".
  - `implement` and `spike` describe the PR description in place of `/pr-summary`.
- `testing.md` (from `tdd`) keeps good tests, seams, mocking and property-based tests. It drops the red-green rules and the horizontal-slicing anti-pattern, and adds an untestable-assertion one.
  - `implement` step 3 builds at the spec's seams holding tests to `testing`; `fix` holds its RED test to `testing` and still reproduces first; `review` loads `testing` on the Standards and Correctness axes.
- `scripts/gate/contract/` holds the bundle contract check (seam 3):
  - `contract.mjs` checks that the router's command and method rows match reference files one to one, that every listed name points at `reference/<name>.md`, that no reference file is unlisted, that every link and heading anchor in the router, references and docs resolves (fences skipped), that every `` `/seed <x>` `` names a command, and that the description names `remember`.
  - `check-bundle.mjs` is `seed.mjs check-bundle`, now a built-in gate step beside `validate` and `validate-memory`. `contract.test.mjs` covers seven small broken bundles.
- Placement decision: `skills/LICENSE` (the MIT notice for the vendored Skill text) moves to `.claude/skills/seed/LICENSE`, the bundle's root. A notice must travel with the text, and `ARCHITECTURE.md`'s bundle row now lists it.
- Deleted: `skills/`, every other `.claude/skills/` folder, `scripts/generate-claude-skills.mjs`, the skills mirror and its test, `scripts/check-skills-contract.mjs` with `skills-contract.mjs` and its test, and the `skills:sync` script. `.claude/skills/` holds only `seed/`.
- Manifest: `directories` is empty, and the 106 shipped Skill files plus the two contract files join `RETIRED`. The tests that asserted `apply` ships the Skill tree are removed. The presence tests now read the reference files and the new names. `retired-skill-names-presence.test.mjs` fails on an old `/<skill>` name or a v4 tracker path in the bundle.
- `.claude/rules/seedling.md` names the `/seed` commands and the bundle contract gate step. #04 makes the file generated.
