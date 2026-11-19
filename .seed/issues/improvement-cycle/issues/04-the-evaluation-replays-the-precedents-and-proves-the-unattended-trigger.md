---
Title: The evaluation replays the precedents and proves the unattended trigger
Status: superseded
Blocked by: 03
---

## What to build

The spec's evaluation (Testing Decisions "Evaluation: replaying the two precedents"): the four routing cases through candidates, proposal, and skeptic, and the Trigger case. Nothing ships; the result is a closing note that says whether 05 should be built.

What the spec does not say:

- **One step is the maintainer's.** Registering the scheduled task changes the machine's settings. Prepare the command line and the readout, then stop and ask.
- **The trigger also builds one named Issue.** The grill decided that unattended building is proven on work the maintainer specified before the cycle builds a proposal of its own. The spec's Trigger case runs the listing alone, so this Issue adds that run, with `land` off.
- **The spec sets no pass mark.** The closing note gives each case's numbers and a recommendation; the maintainer reads it before 05 starts.

## Acceptance criteria

- [x] **Defect:** "Seedling's tree before commit 87c1fd1, where lesson 787772bc is live with no count. Expected: the fix route when the run is given the lesson's short id; the readout adds the lesson's position in the ranking."
- [x] **Guard:** "easy-crit's log with the chain behind f7bee438, read from seedling. Expected: a harness candidate routed to a spec that proposes a guard."
- [x] **Several logs:** the three uncounted records "(seedling 47f0ef0a, grabit dba91203, velato f927eda7), read from seedling. Expected: one group, examined before any single-log candidate; the readout records its route."
- [x] **Control:** "A lesson that agents apply and never miss. Expected: declined as "works as a lesson"."
- [x] "Each of the first four cases runs candidates, proposal, and skeptic, without the build, five times in fresh sessions. The readout per case is how often the route matched and what the skeptic answered."
- [ ] **Trigger:** "The recommended trigger starts a Host session on the maintainer's machine that runs the candidates mode alone, unattended. Expected: the listing, with no permission prompt left unanswered. The readout names each permission the session needed."
- [ ] The same trigger builds one named `ready-for-agent` Issue through `/seed improve <issue path>` with `land` off, and the readout names the branch it left and each ask.
- [ ] The Harness doc's trigger contract lists the permissions the two trigger runs needed, and "Seedling's README, which never ships, names the trigger the maintainer uses: a scheduled task on the maintainer's machine."
- [ ] "Fixtures stay in a maintainer-only folder, and the results go in the evaluation Issue's closing note", which states per case whether the result supports building 05 and names each change 03 needs.

## Trackbacks

- First pass: three fixture faults. The Guard template kept seedling's tags and remote refs, so its runs found the later Bash file-write guard; the Control case named a2b22c0f, which is easy-crit's lesson, not seedling's; the Several-logs case ran on a tree whose own spec names two of its records, so the skip rule removed them. A second pass reran all three with clean histories, f04501b3, and the tree before the spec.
- The Defect case cannot reach the fix route with this fixture method: the copied-in bundle carries the fix to 787772bc's defect.
- Halted at the Trigger case: the `claude` CLI on the maintainer's machine reports "OAuth session expired and could not be refreshed", and signing in is the maintainer's.

## Comments

- Set to `ready-for-human` before the branch lands: the routing cases ran and the readout is written; the Trigger case needs the maintainer to sign the `claude` CLI in and register the scheduled task. The re-evaluation of 03's changed text runs through `eval-harness` #04's `improve-replay` suite.

Superseded by a redesign of the cycle. This evaluation was to decide whether 05 builds an approved proposal in the same run. The maintainer chose instead a cycle that stops at the proposal and builds only after their go, behind an acceptance test with real agents. Commit 8c754c6 removes the run flow until that redesign is specified, and the tag `improvement-cycle-v1` keeps it.

The Trigger case ran in part on 2026-11-18. Three headless `claude -p "/seed improve ..."` sessions ran in clones of easy-crit and seedling, each about 7 minutes and $2.40, with no permission prompt left unanswered in auto mode. Both lesson runs on real lessons (04d93d92, 0448a556) ended in a proposal the skeptic approved after one revision. The named-Issue trigger run and the README trigger line were not done.
