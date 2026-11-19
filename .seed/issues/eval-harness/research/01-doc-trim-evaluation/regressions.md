# Regressions and coverage problems, by doc

Each regression is a scenario where Sonnet answered worse from the trimmed text than from the pre-trim text. "Fix" is the grader's proposed restoring sentence; check it against the doc before applying.

## improve — `.claude/skills/seed/reference/improve.md` (old 20/20, new 17.5/20)

### Scenario 1

**Question.** A `/seed improve` run finds `.seed/.local/improve.lock` already present in the main checkout. Case A: the lock is dated 30 hours ago. Case B: it is dated 2 hours ago. What does the run do in each case, and what happens to the lock at the end?

**Cause.** The Lock bullet (line 24) says only 'a run died: replace it.' The old text said 'remove it and take it again'. Neither NEW answer re-takes the lock exclusively. NEW-2 even says the set -C create would fail on the existing file and that the doc gives no way to replace the lock.

**Fix.** Change 'a run died: replace it.' to 'a run died: remove it and take it again with the same exclusive create.'

### Scenario 5

**Question.** A ranked run's candidates after skips are, in order: C1 names a different platform, C2 is a harness pitfall and the run is in a consumer (no `improve.bundleSource`), C3 is declined as "works as a lesson", C4 indicates a shortcoming, C5, C6. Which are examined, which is proposed, and what does the report list?

**Cause.** The Report section (line 89) says the report names 'every candidate skipped, declined, or not examined'. Nothing limits 'not examined' to the rest of the three. The old text said 'the report names the rest of the three as not examined'. Both NEW answers list C6 as not examined in the report, but C6 is never reached.

**Fix.** In Examine step 4, after '1 proposal per run at most.', add: 'The report names the rest of the three as not examined.'

## challenging — `.claude/skills/seed/reference/challenging.md` (old 19/20, new 17.5/20)

### Scenario 5

**Question.** The skeptic finds the proposal's prose is clumsy and several sections need rewording, but the premise and approach are sound. Which verdict fits: approve, revise, or reject?

**Cause.** Line 19 of the NEW text reads 'Reject means the premise or approach fails.' It dropped the old clause 'not that the text needs work', which told the skeptic that a text needing work gets revise rather than reject. Only 'Refute the proposal; its prose is not the target' is left, so both NEW answers chose approve.

**Fix.** Change line 19 to: 'Reject means the premise or approach fails, not that the text needs work.'

## memory — `.claude/skills/seed/docs/memory.md` (old 20/20, new 19/20)

### Scenario 10

**Question.** A Path trigger fires on `Edit src/x.ts`. A subagent spawned later edits the same file. Then the same tool event (same `tool_use_id`) is redelivered, and later another hook denies an edit to a matching file. Also, the agent edits `.seed/memory/log.jsonl`. Which deliveries happen? And what does the agent get from the SessionStart catalog when it is a subagent, or when the catalog is long?

**Cause.** Path triggers, 'Once per agent' bullet (line 174): 'A subagent gets lessons its parent saw.' This reads as the subagent inheriting the parent's already-seen set, so it gets nothing new. Both NEW answers concluded the subagent's edit re-delivers nothing. The old text said the subagent gets a lesson its parent already saw, since it starts with an empty context.

**Fix.** Replace it with: 'A subagent gets a lesson again even when its parent already saw it, since it starts with an empty context.'

## issue-tracker — `.claude/skills/seed/docs/issue-tracker.md` (old 20/20, new 18.5/20)

### Scenario 2

**Question.** You run `seed.mjs new-issue feat 'X' --blocks 02,07` where #02 has Status: done and #07 does not exist. What happens?

**Cause.** Line 24: '--blocks <NN,NN> adds the new issue to Blocked by: on each listed issue, and writes nothing if one is missing or terminal.' The old text said the command refuses with nothing written. The new wording leaves it unclear whether the new issue file is also skipped, and both NEW answerers hedged on that point.

**Fix.** - `--blocks <NN,NN>` adds the new issue to `Blocked by:` on each listed issue; if any listed issue is missing or terminal, `new-issue` refuses and writes nothing, not even the new issue.

### Scenario 8

**Question.** When should you pass `--note-file` to close, and can you pass the note inline like `--note-file "deviated from spec"`?

**Cause.** Line 59 removed the definition of a Closure note ('information that did not exist when the implementation was written ... after-the-fact verification'). Only the example 'such as a deliberate deviation' and a link to CONTEXT.md remain. Both NEW answers give the deviation example but not the criterion for when the flag applies.

**Fix.** - `--note-file <path>` adds a **Closure note** (`CONTEXT.md`), information that did not exist when the implementation was written, such as a deliberate deviation or after-the-fact verification, to `## Comments` and commits the closure separately.

## clean-english — `.claude/skills/seed/reference/clean-english.md` (old 20/20, new 18.5/20)

### Scenario 2

**Question.** You are writing a code comment that says 'You should note that this retries twice.' and a README line that says 'Users must configure the API key before the client can be used.' How should each be rewritten?

**Cause.** Line 62 of the NEW text keeps only the ADR example ("You need to use Postgres here." -> "We chose Postgres..."). The code-comment example "You should note that this retries twice." -> "The loader retries twice before giving up." is gone. With no comment example to copy, NEW-2 cut "you" and wrote the subjectless fragment "Retries twice.", which drops the named subject the rule requires.

**Fix.** Add a comment example under Match person to the artefact: - Comment: "You should note that this retries twice." → "The loader retries twice before giving up."

### Scenario 8

**Question.** Rewrite 'Click Save after you've confirmed all fields are filled in.' and 'Enable the RBAC policy before the CRD is applied, or the reconciler will error.'

**Cause.** Line 55 of the NEW text trims the jargon example to "Enable the RBAC policy before the CRD is applied." -> "Enable role-based access control (RBAC) before applying the CustomResourceDefinition (CRD).", which removes ", or the reconciler will error" from both halves. Both NEW answerers read the example as dropping the consequence clause. Their rewrites drop it, and they say the document leaves the clause undecided. Neither names the passive-to-active change either.

**Fix.** Restore the clause on line 55: "Enable the RBAC policy before the CRD is applied, or the reconciler will error." → "Enable role-based access control (RBAC) before applying the CustomResourceDefinition (CRD), or the reconciler will error."

## help — `.claude/skills/seed/reference/help.md` (old 20/20, new 19/20)

### Scenario 10

**Question.** A user says `/seed architecture` surfaced a deepening opportunity they like — what next? And when does diagnosing-bugs hand off to architecture?

**Cause.** In the NEW Codebase health bullet, '/seed architecture ... the one you pick becomes an idea for /seed grill', the line linking architecture to codebase-design is gone. The old text had 'It's the survey that finds the candidates; codebase-design is the bench you design the chosen one on'. The Vocabulary bullet for codebase-design no longer mentions architecture either, so neither NEW answer says to design the chosen module's shape with codebase-design. The tight-feedback-loop prerequisite is missing from all four answers, so it is not a regression.

**Fix.** End the /seed architecture bullet with: 'design the chosen one's shape on [codebase-design](codebase-design.md).'

## tracker-internals — `.claude/skills/seed/docs/tracker-internals.md` (old 20/20, new 19/20)

### Scenario 2

**Question.** An agent wants to add `State: area` to an existing spec.md that has no frontmatter, and later considers writing `State: done` once all its tickets are terminal. Which is allowed?

**Cause.** Line 7 says State: 'can be added to a sealed spec' with no link to the written-once rule, which only appears later in line 21. Both NEW answers weaken or drop the rule: NEW-1 says State is 'normally' written once at founding, and NEW-2 leaves the rule out. The old text joined line 7's permission to its restriction with 'but a body never changes once written', and line 21 opened with 'Written once at a feature's founding, never rewritten' and added that done 'can never be stored, only computed'.

**Fix.** Line 7: 'The frontmatter fence is bookkeeping, so `State:` can be added once to a sealed spec that lacks it and is never rewritten; a body never changes.'

## SKILL — `.claude/skills/seed/SKILL.md` (old 19.5/20, new 19/20)

### Coverage: weakened

**Rule.** The files are the tracker; there is no GitHub issue to find or close (OLD tracker bullet 'Where it lives').

**Fix.** In the 'Where it lives' bullet, add: "The files are the tracker; there is no GitHub issue to find or close." (docs/issue-tracker.md only lists 'Files, not GitHub Issues' as a settled decision not to re-propose. That forbids proposing a switch, not reaching for gh issue to find or close work.)

### Coverage: weakened

**Rule.** Work on an Issue opens with `seed.mjs start <issue path>` and ends with `seed.mjs close <issue path>` (OLD start/close ritual).

**Fix.** Begin the start/close ritual bullet with: "Work on an Issue opens with `seed.mjs start <issue path>` and ends with `seed.mjs close <issue path>`." (NEW says what each command does but never requires opening and ending work with them. docs/issue-tracker.md has only a Stop-hook reminder to close and nothing requiring start before work.)

## architecture — `.claude/skills/seed/reference/architecture.md` (old 20/20, new 19/20)

### Scenario 5

**Question.** While exploring you find a small helper module you suspect is shallow. How do you decide whether it is a real deepening candidate?

**Cause.** NEW line 26 recasts the deletion test as a pass/fail gate: 'A suspected shallow module is a candidate when it passes the deletion test: deleting it would concentrate complexity, not just move it.' It drops the old instruction to apply the test to anything suspected shallow, and the line 'A "yes, concentrates" is the signal you want.' NEW-2 misread the test and called a pass-through 'a true shallow-module candidate'. NEW-1 gave only the gate. Neither NEW answer mentions using the codebase-design terms exactly, a rule that now appears only in the intro (line 5), away from the friction list.

**Fix.** Replace line 26 with: 'Apply the **deletion test** to anything you suspect is shallow: would deleting it concentrate complexity, or just move it? A "yes, concentrates" is the signal of a deepening candidate; name it in codebase-design terms.'

## codebase-design-deepening — `.claude/skills/seed/reference/codebase-design-deepening.md` (old 19.5/20, new 20/20)

### Coverage: weakened

**Rule.** Category 3 (Remote but owned) recommendation shape: phrase the recommendation as 'Define a port at the seam, implement an HTTP adapter for production and an in-memory adapter for testing, so the logic sits in one deep module even though it's deployed across a network.' NEW keeps the port/adapter mechanics but drops the template and its stated payoff (logic in one deep module despite network deployment), so a recommendation written from NEW may omit why the port is worth it.

**Fix.** Recommend it as: "Define a port at the seam, with an HTTP adapter for production and an in-memory adapter for tests, so the logic sits in one deep module though it is deployed across a network."

## codebase-design — `.claude/skills/seed/reference/codebase-design.md` (old 20/20, new 17.5/20)

### Scenario 2

**Question.** A reviewer argues a module is shallow because its TypeScript signature is just `parse(input: string): Ast`, while you argue its interface is larger. What counts as the module's interface?

**Cause.** The trimmed text drops the 'Rejected framings' section, which said that reading 'interface' as the TypeScript `interface` keyword or a class's public methods is too narrow. The Interface entry's _Avoid_ list (line 11) now names only 'API, signature', so neither NEW answer mentions the rejected keyword/public-methods framing.

**Fix.** Extend line 11's avoid list: "_Avoid_: API, signature, the TypeScript `interface` keyword, a class's public methods (all name only part of the surface)."

### Scenario 8

**Question.** A Postgres repository has a tiny role at the seam but a large body of code; an in-memory fake fills a large slot with little code. When do you call each an 'adapter' versus talk about its 'implementation'?

**Cause.** Line 13 compresses the contrast to 'A small adapter can have a large implementation (a Postgres repo), and a large adapter a small one (an in-memory fake)', and it drops 'Distinct from Adapter' and the role-vs-substance pairing. Line 19 keeps 'role' but loses 'not substance (what's inside)'. Both NEW answers keep 'adapter = role' and the implementation sizes, but neither calls the Postgres repo a small adapter or the fake a large one.

**Fix.** Line 13: "Implementation — the module's body of code, its substance; adapter names its role. A Postgres repo is a small adapter with a large implementation; an in-memory fake is a large adapter with a small implementation. Say \"adapter\" when the seam is the topic, \"implementation\" otherwise."

## tickets — `.claude/skills/seed/reference/tickets.md` (old 20/20, new 19/20)

### Scenario 1

**Question.** The tickets breakdown is already published and committed. While working, you discover a prerequisite Issue nobody planned that must land before Issues 03 and 04. What do you do?

**Cause.** Line 28 keeps only 'A prerequisite found after publishing is a `seed.mjs new-issue … --blocks` run, not a rewrite of this breakdown.' The old text ended that sentence with a pointer to `.claude/skills/seed/docs/issue-tracker.md`; without it NEW-2 stopped at the command and gave neither the next-free-number rule, the Blocked-by update on 03 and 04, nor the ban on sub-numbering.

**Fix.** A prerequisite found after publishing is a `seed.mjs new-issue … --blocks <NN,NN>` run, not a rewrite of this breakdown: it takes the next free number and joins the Blocked by of each Issue it blocks (`.claude/skills/seed/docs/issue-tracker.md`).

### Scenario 3

**Question.** In a wide refactor, even the individual migrate batches cannot stay green on their own. How do you structure the Issues?

**Cause.** Line 38 drops the old 'keep the sequence'. It says only that the batches share an integration branch and block a final integrate-and-verify Issue. NEW-2 kept 'expand and migrate' and left out the contract. NEW-1 said the doc leaves it open where the contract goes.

**Fix.** When even the batches cannot stay green alone, keep the expand–migrate–contract sequence, but the batches share an integration branch and all block a final integrate-and-verify Issue, the only one that promises green.
