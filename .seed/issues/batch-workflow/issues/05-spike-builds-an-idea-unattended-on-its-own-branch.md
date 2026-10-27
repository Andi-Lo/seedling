---
Title: spike builds an idea unattended on its own branch
Status: ready-for-agent
Blocked by: #04
---

## What to build

The `/spike` Skill. Delivers user stories 46–54 and 60, as the spec's Implementation Decision
"Spike" describes it. Tested at seam 3, the Skill-text contracts.

Not in the spec: a Spike runs `/implement`'s Batch from #04 with its stop conditions reduced to
irreversible actions, so it carries no Batch logic of its own. Discarding a Spike deletes a branch
and a worktree, so both the keep and the discard step ask the user before acting.

## Acceptance criteria

- [ ] `/spike <idea>` creates a worktree and branch, explores, writes a spec with a "Decided without you" section, cuts Issues, and runs a Batch.
- [ ] Its spec and Issues stay on the Spike's branch.
- [ ] The Spike stops only for irreversible actions and never pushes on its own.
- [ ] It ends with a report of what it built, the decisions it took, and how to try it, then asks keep or discard.
- [ ] Keep lands the branch as a PR after confirmation; discard deletes the worktree and branch after confirmation.
- [ ] The router lists `/spike` beside `/explore-spec` and says when to reach for each.
- [ ] The new Skill is registered for shipping, and text-contract tests pin the rules above.
- [ ] `npm run skills:sync`, `npm run lint`, and `npm run test:scripts` pass.
