# To Tickets

Break a plan, spec, or conversation into a set of **Issues** — tracer-bullet vertical slices, each declaring the Issues that **block** it.

The issue tracker and triage label vocabulary are documented in `.claude/skills/seed/docs/issue-tracker.md` and `.claude/skills/seed/docs/triage-labels.md`.

## Process

### 1. Gather context

Work from whatever is already in the conversation context. If the user passes a spec path as an argument, read it in full.

### 2. Explore the codebase (optional)

If you have not already explored the codebase, do so to understand the current state of the code. Issue titles and descriptions should use the project's domain glossary vocabulary, and respect ADRs in the area you're touching.

Look for opportunities to prefactor the code to make the implementation easier. "Make the change easy, then make the easy change."

### 3. Draft vertical slices

Break the work into **tracer bullet** Issues.

<vertical-slice-rules>

- Each slice cuts a narrow but COMPLETE path through every layer (schema, API, UI, tests) — vertical, NOT a horizontal slice of one layer
- A completed slice is demoable or verifiable on its own
- Each slice is small enough to review on its own; a Batch works several in one session
- Any prefactoring should be done first

</vertical-slice-rules>

Give each Issue its **blocking edges** — the other Issues that must complete before it can start. An Issue with no blockers can start immediately. A prerequisite discovered after this breakdown is already published is a `seed.mjs new-issue … --blocks` run, not a rewrite of this breakdown (`.claude/skills/seed/docs/issue-tracker.md`).

**Cover the spec's Behaviours.** When the source is a spec with a Behaviours list, every Behaviour is delivered by an Issue and checked by one of that Issue's acceptance criteria. A Behaviour split across Issues names the part each delivers. Name any Behaviour no Issue covers when you quiz the user.

**Wide refactors are the exception to vertical slicing.** A **wide refactor** is one mechanical change — rename a column, retype a shared symbol — whose **blast radius** fans across the whole codebase, so a single edit breaks thousands of call sites at once and no vertical slice can land green. Don't force it into a tracer bullet; sequence it as **expand–contract**. First expand: add the new form beside the old so nothing breaks. Then migrate the call sites over in batches sized by blast radius (per package, per directory), each batch its own Issue blocked by the expand, keeping CI green batch to batch because the old form still exists. Finally contract: delete the old form once no caller remains, in an Issue blocked by every migrate batch. When even the batches can't stay green alone, keep the sequence but let them share an integration branch that all block a final integrate-and-verify Issue — green is promised only there.

### 4. Quiz the user

Present the proposed breakdown as a numbered list. For each Issue, show:

- **Title**: short descriptive name
- **Blocked by**: which other Issues (if any) must complete first
- **What it delivers**: the end-to-end behaviour this Issue makes work, and the spec's Behaviours it covers, by number

Ask the user:

- Does the granularity feel right? (too coarse / too fine)
- Are the blocking edges correct — does each Issue only depend on Issues that genuinely gate it?
- Should any Issues be merged or split further?

Iterate until the user approves the breakdown.

### 5. Publish the Issues

Publish the approved Issues in dependency order, blockers first, each with `seed.mjs new-issue <feature-slug> "<title>" --status ready-for-agent --blocked-by <NN,NN>` (flags and layout in `.claude/skills/seed/docs/issue-tracker.md`). The command numbers the file from `01` and writes the frontmatter; `ready-for-agent` because the Issues are agent-grabbable by construction. Then write each body with `Write`/`Edit` against the file the command created:

- `## What to build` names the slice and the spec sections it delivers (Behaviours by number, Implementation Decisions by heading; a spec written with User Stories is cited by story number), and adds only what the spec does not say — a divergence, an ordering trap, a finding from cutting. Never retell the spec.
- `## Acceptance criteria` is a checkbox list, one criterion per box.

Avoid specific file paths or code snippets in either section — they go stale fast. Exception: if a prototype produced a snippet that encodes a decision more precisely than prose can (state machine, reducer, schema, type shape), inline it and note briefly that it came from a prototype. Trim to the decision-rich parts — not a working demo, just the important bits.

Work the unblocked Issues: any Issue whose blockers are all done. For a purely linear chain that means top to bottom.

## Ending the phase

This phase's terminal state is a committed spec and Issues on the default branch — a tracker that lives on a feature branch isn't a tracker, and the unblocked set only means one thing if every implementer reads the same canonical set. Commit the published Issue files there before implementation starts.

Next phase: `/seed implement`, which works the Issues as one Batch.
