---
Title: spike builds an idea unattended on its own branch
Status: done
Blocked by: #04
---

## What to build

The `/spike` Skill. Delivers user stories 46–54 and 60, as the spec's Implementation Decision
"Spike" describes it. Tested at seam 3, the Skill-text contracts.

Not in the spec: a Spike runs `/implement`'s Batch from #04 with its stop conditions reduced to
irreversible actions, so it carries no Batch logic of its own. Discarding a Spike deletes a branch
and a worktree, so both the keep and the discard step ask the user before acting.

## Acceptance criteria

- [x] `/spike <idea>` creates a worktree and branch, explores, writes a spec with a "Decided without you" section, cuts Issues, and runs a Batch.
- [x] Its spec and Issues stay on the Spike's branch.
- [x] The Spike stops only for irreversible actions and never pushes on its own.
- [x] It ends with a report of what it built, the decisions it took, and how to try it, then asks keep or discard.
- [x] Keep lands the branch as a PR after confirmation; discard deletes the worktree and branch after confirmation.
- [x] The router lists `/spike` beside `/explore-spec` and says when to reach for each.
- [x] The new Skill is registered for shipping, and text-contract tests pin the rules above.
- [x] `npm run skills:sync`, `npm run lint`, and `npm run test:scripts` pass.

## Built

- `skills/spike/SKILL.md` — a new Skill, beside its siblings in `skills/`. It is user-invoked (`disable-model-invocation`) and ships whole with the Skill tree through the manifest's `directories` tier. Sections: Run, Stops, Report then keep or discard.
- `skills/spike/agents/openai.yaml` — the interface card, following every Skill's `agents/` convention.
- `scripts/lib/spike-presence.test.mjs` — text-contract test (seam 3), a sibling of the two Batch presence tests. It is `exclude`-tier in the manifest and listed in `SCRIPTS_LIB_EXCLUDES`.
- Router: `ask-matt` places `/spike` in the same step as `/explore-spec` and says when to reach for each. `WORKFLOW.md` adds a Phase 1 paragraph and a row in its decision table.
- Placement decision: a Spike runs a Batch by reading `skills/implement/SKILL.md`, not by invoking `/implement`, so `/implement` stays user-invoked. Its start gate becomes a posted record, and land is always no.
- Placement decision: the discard step names `git worktree remove` but describes the branch delete in prose. The user's git-guardrail hook blocks any shell command whose text contains the forced-delete flag, including a heredoc writing it into a file. Discard needs the user's confirmation anyway.
