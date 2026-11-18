# To Tickets

Break a plan, spec, or conversation into **Issues**: tracer-bullet vertical slices, each declaring the Issues that **block** it. Tracker and label rules: `.claude/skills/seed/docs/issue-tracker.md` and `.claude/skills/seed/docs/triage-labels.md`.

## Process

### 1. Gather context

Work from the conversation. If the user passes a spec path, read the spec in full.

### 2. Explore the codebase (optional)

Explore the code if you have not yet. Use the project's glossary terms in Issue titles and descriptions, and respect the ADRs in the area. Look for prefactoring that makes the change easy before you make it.

### 3. Draft vertical slices

Break the work into **tracer bullet** Issues.

<vertical-slice-rules>

- Each slice cuts a narrow but COMPLETE path through every layer (schema, API, UI, tests): vertical, NOT a horizontal slice of one layer.
- A completed slice is demoable or verifiable on its own.
- Each slice is small enough to review alone; a Batch works several in one session.
- Prefactoring comes first.

</vertical-slice-rules>

Give each Issue its **blocking edges**: the Issues that must complete before it starts. A prerequisite found after publishing is a `seed.mjs new-issue … --blocks <NN,NN>` run, not a rewrite of this breakdown: it takes the next free number and joins the `Blocked by:` of each Issue it blocks (`.claude/skills/seed/docs/issue-tracker.md`).

**Cover the spec's Behaviours.** When the source spec has a Behaviours list, every Behaviour is delivered by some Issue, one of whose acceptance criteria checks it, and the quiz lists each Issue's Behaviours by number. A Behaviour split across Issues names the part each delivers. Name any uncovered Behaviour when you quiz the user.

**Wide refactors are the exception to vertical slicing.** A **wide refactor** is one mechanical change (rename a column, retype a shared symbol) whose **blast radius** spans the codebase, so no vertical slice can land green. Sequence it as **expand–contract**:

1. Expand: add the new form beside the old, so nothing breaks.
2. Migrate the call sites in batches sized by blast radius (per package, per directory). Each batch is its own Issue, blocked by the expand, and keeps CI green because the old form still exists.
3. Contract: delete the old form once no caller remains, in an Issue blocked by every migrate batch.

When even the batches cannot stay green alone, keep the expand–migrate–contract sequence, but the batches share an integration branch and all block a final integrate-and-verify Issue, the only one that promises green.

### 4. Quiz the user

Present the breakdown as a numbered list. For each Issue, show:

- **Title**: short descriptive name
- **Blocked by**: the Issues, if any, that must complete first
- **What it delivers**: the end-to-end behaviour it makes work, and the spec's Behaviours it covers, by number

Ask:

- Does the granularity feel right (too coarse, too fine)?
- Does each Issue depend only on Issues that genuinely gate it?
- Should any Issues merge or split?

Iterate until the user approves the breakdown.

### 5. Publish the Issues

Publish the approved Issues blockers first, each with `seed.mjs new-issue <feature-slug> "<title>" --status ready-for-agent --blocked-by <NN,NN>`. The command numbers the file from `01` and writes the frontmatter. Then write each body with `Write`/`Edit` into the file it created:

- `## What to build` names the slice and the spec sections it delivers (Behaviours by number, Implementation Decisions by heading, User Stories by story number), and adds only what the spec does not say: a divergence, an ordering trap, a finding from cutting. Never retell the spec.
- `## Acceptance criteria` is a checkbox list, one criterion per box.

Leave file paths and code snippets out of both sections. Exception: inline a prototype snippet that encodes a decision more precisely than prose can (state machine, reducer, schema, type shape), trimmed to its decision-rich parts, and note that it came from a prototype.

Work the unblocked Issues: those whose blockers are all done. A linear chain runs top to bottom.

## Ending the phase

Commit the spec and the published Issue files to the default branch before implementation starts, so every implementer reads one tracker and one unblocked set.

Next phase: `/seed implement`, which works the Issues as one Batch.
