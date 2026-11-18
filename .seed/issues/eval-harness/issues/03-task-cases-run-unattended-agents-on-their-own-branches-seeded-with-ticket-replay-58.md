---
Title: Task cases run unattended agents on their own branches, seeded with ticket-replay #58
Status: ready-for-agent
Blocked by: 02
---

## What to build

Practical tests: an agent works a prompt unattended, mechanical checks judge the outcome, and a grader judges it blind.

Delivers Behaviours 10, 11 and 13 in full, and these in part:

- 2: the task kind
- 9: each agent's own worktree and branch
- 17: cleaning worktrees, and `--keep`
- 18: the Skill's instructions for task runs, for keeping a run's useful code, and for cleanup
- 19: the `ticket-replay` suite

Implementation Decisions: Grading (task), Run id.

Findings from cutting:

- A Workflow worktree starts at the session's HEAD, not at the variant. Each task agent therefore switches to its own branch from its variant before it starts, and confirms the commit it stands on.
- A fresh worktree has no dependencies installed, so each agent installs them first. Its token use includes that.
- #58 is fixed on master through Andi-Lo/seedling#87. The replay starts from the commit before that fix.
- That replay base already holds fixes/11. The ticket's live part is the `git rm --cached` plus `.gitignore` case, and the mechanical checks test all three of its cases anyway.
- The trim evaluation's six #58 runs are prior art for the prompt, the step budget and the grader's rubric.

## Acceptance criteria

- [ ] A task case names its starting ref, prompt, step budget, mechanical checks and rubric. `prepare` refuses one that lacks any of them.
- [ ] Each task agent works in its own worktree on `eval/<run-id>/<variant>-<case>-<n>`, starting from its variant's commit.
- [ ] An agent that reaches its step budget, or meets the same failure three times in a row, commits what it has to its branch and reports that it stopped.
- [ ] No task agent pushes, touches a remote, or commits outside its own branch.
- [ ] `check` runs each case's mechanical checks against every branch the run produced and records pass or fail per check.
- [ ] The grader scores each task run blind on criteria met, process (0–10) and quality (0–10), and says whether its code is worth reusing.
- [ ] `clean` removes the run's worktrees and branches after the maintainer confirms. A branch given with `--keep` survives, together with the run folder.
- [ ] The `ticket-replay` suite holds #58 from its pre-fix commit, with mechanical checks for its acceptance criteria. One run of it has a report.
- [ ] The smoke suite's trivial task case runs end to end, and its result is recorded in Built.
- [ ] The Skill's instructions cover when a task suite is worth its cost, keeping a run's code, and cleanup.
