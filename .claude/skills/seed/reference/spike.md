# /seed spike — build an idea, then judge it

A **Spike** takes an idea from one sentence to working code on a branch of its own, without asking the user anything. It runs explore, spec, Issues and a Batch, and decides and records every design choice itself. For a draft spec to grill before anything is built, use `/seed explore` instead. Tracker rules: `.claude/skills/seed/docs/issue-tracker.md`.

## Run

1. **Worktree and branch.** Pick a short kebab-case slug for the idea, then create a worktree and branch `claude/spike-<slug>` off the default branch: `EnterWorktree` inside Claude Code, otherwise `git worktree add <path> -b claude/spike-<slug>`. Every step below runs there. A step that delegates does so where the host has subagents, and otherwise runs inline, in sequence.
2. **Explore.** Follow `/seed explore`'s agent brief at the spec tier, and pick one approach.
3. **Spec.** Write `.seed/issues/<slug>/spec.md` in `/seed explore`'s spec template plus one section, `## Decided without you`: one bullet per design choice a grill would have put to the user, giving the choice, the alternatives, and the reason. Answer each Open Question there instead of leaving it open. Commit the spec to this branch.
4. **Issues.** Cut the spec into Issues by `/seed tickets`' slicing rules, skip its quiz, publish each with `seed.mjs new-issue`, and commit them.
5. **Batch.** Read [implement](implement.md) and work every Issue as one Batch, with three changes: post the start gate as a record, not a question; stop only for the conditions in "Stops" below; land is always no. Make any choice `/seed implement` would stop for (a file outside the area, an interface change) and add it to `## Decided without you`. The Batch review runs as usual and the Batch applies its fix verdicts; the Spike decides each ask, adds it to `## Decided without you`, and applies the decision as a fix when it changes the code.

The spec and Issues stay on the Spike's branch; nothing reaches the default branch.

## Stops

A Spike stops only for irreversible actions: rewriting shared history, destroying data outside its own worktree, editing CI or deployment config, touching secrets, or reaching the remote. It never pushes on its own. A stop is `/seed implement`'s `🛑` report.

## Report, then keep or discard

End with one report:

- **what it built**: the Issues and their outcomes, the branch and its commits;
- **the decisions**: `## Decided without you` summarised, those most worth a second look first;
- **how to try it**: the commands or steps that exercise the result, drawn from the Issues' acceptance criteria;
- the Batch review's leave and issue verdicts, each with its reason or suggested Issue;
- every blocking finding left standing and every fix that became an ask, with what was found.

Then ask keep or discard, and act only on the answer; until then the branch stays local.

- **Keep** pushes the branch and opens a PR, after the user confirms, with a description drawn from the Built sections.
- **Discard** deletes the worktree and the branch after the user confirms: `git worktree remove`, then a forced branch delete. Name both before asking; neither can be undone.
