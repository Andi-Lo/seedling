---
name: spike
description: "Build an idea for real, unattended, on its own worktree and branch — explore, spec, Issues, and a Batch — then report and ask keep or discard."
argument-hint: "<idea>"
disable-model-invocation: true
---

# /spike — build an idea, then judge it

A **Spike** takes an idea from one sentence to working code without asking you anything on the way, so you judge a result instead of a plan. It runs the whole pipeline — explore, spec, Issues, a Batch — on a branch of its own, decides every design choice itself, and writes each one down. At the end you keep it as a PR or delete it whole.

Reach for `/explore-spec` instead when you want a draft spec to grill before anything is built. A Spike skips the grill, which is acceptable only because its result is judged and its branch can be thrown away.

The tracker is documented in `.seed/agents/docs/issue-tracker.md`.

## Run

1. **Worktree and branch.** Pick a short kebab-case slug for the idea and create a worktree and branch `claude/spike-<slug>` off the default branch — `EnterWorktree` inside Claude Code, `git worktree add <path> -b claude/spike-<slug>` otherwise. Everything below happens there.
2. **Explore.** Follow `/explore-spec`'s agent brief at the spec tier: read `CONTEXT.md` and the ADRs, explore the codebase before assuming, weigh two or three approaches, and pick one.
3. **Spec.** Write `.seed/issues/<slug>/spec.md` in `/explore-spec`'s spec template, with one extra section, `## Decided without you`: every design choice the Spike made that a grill would have put to you — the choice, the alternatives, and the reason, one bullet each. An Open Question is answered there instead of left open. Commit the spec.
4. **Issues.** Cut the spec into Issues by `/to-tickets`' slicing rules, skipping its quiz, and publish each with `npm run seed:new-issue`. Commit them.
5. **Batch.** Read `skills/implement/SKILL.md` and work every Issue as one Batch, with three changes: the start gate is posted as a record, not a question; the stop conditions shrink to the one in "Stops" below; and land is always no. A choice `/implement` would stop for — a file outside the area, an interface change — is made and added to `## Decided without you`. The Batch review runs as usual, and its blocking findings are fixed through `/fix`.

The spec and Issues stay on the Spike's branch. Nothing is committed to the default branch, so a discarded Spike leaves nothing behind.

## Stops

A Spike stops only for irreversible actions: rewriting shared history, destroying data outside its own worktree, editing CI or deployment config, touching secrets, or reaching the remote. It never pushes on its own. A stop is `/implement`'s `🛑` report: where it stands, what happened, and the recommended move.

## Report, then keep or discard

End with one report:

- **what it built** — the Issues and their outcomes, the branch and its commits;
- **the decisions** — `## Decided without you`, summarised, the ones most worth a second look first;
- **how to try it** — the commands or steps that exercise the result, drawn from the Issues' acceptance criteria;
- the Batch review's advisory findings.

Then ask keep or discard, and act only on the answer.

- **Keep** pushes the branch and opens a PR with a description from `/pr-summary`, after the user confirms. The PR carries the spec, the Issues, and their Built sections, the same record as planned work.
- **Discard** deletes the worktree and the branch after the user confirms: `git worktree remove`, then a forced branch delete, since the branch was never merged. Name both before asking; neither can be undone.

Silence is neither: the branch stays local until the user answers.
