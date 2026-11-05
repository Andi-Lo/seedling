---
State: effort
---

## Problem Statement

The memory log grows, and nobody can tell whether it helps. Lessons pile up, none is judged after it is written, and no one can see which lessons prevented a mistake and which only cost context.

The lessons are also unsharp. `/seed remember` asks for trigger → lesson → correction but accepts a principle as the correction. In a velato Batch the digest held "build every rule in the spec section an Issue points at, or stop and ask". The agent read it at claim, built Issue #2 from its acceptance criteria alone, and skipped a rule of the cited section that no criterion named. The Batch review caught it. The agent's own diagnosis: the entry stated a principle and named no action, it was one entry in a long digest, and eleven ticked boxes felt finished.

The Lesson sweep then discarded the evidence. It has no rule for a Trackback that matches a lesson already in the log, so it called the Trackback a duplicate and recorded nothing. A lesson that failed to prevent its own pitfall looked the same as one that worked.

The log only grows. A tombstone hides a lesson from the digest, and no rule ever writes one. A harness-hardening claim in seedling prints 16 lessons, about 3,000 words of prose, at every claim. Every repository with memory on carries its own log, so curating by hand does not scale.

## Solution

A lesson earns its place by evidence, and the Lesson sweep curates the log by rule.

- **Every lesson is When / Do / Check / Because.** When names a moment the agent will notice; Do is one step; Check is the evidence the step happened; Because is the cost the lesson prevents. `/seed remember` teaches the shape with writing rules, and `seed.mjs remember` refuses a new lesson without it.
- **An applied lesson leaves a line.** The digest prints each lesson with a short id. When a lesson changes what the agent does, the agent writes `Lesson <id> applied: <evidence>` in the Issue's Built section.
- **A matched Trackback is a missed lesson.** The sweep compares each Trackback with the lessons in scope. A match means the lesson's When came up and its pitfall happened anyway. The first miss sharpens the lesson; the second retires it.
- **A lesson that does not apply counts for nothing.** A server lesson in a client Batch is neither applied nor missed.
- **A hard cap.** A digest shows at most 30 lessons: 20 for the feature, 10 repo-global. A new lesson in a full scope takes the slot of the weakest one, the lesson with the oldest evidence that its When comes up, or is not written.
- **Stale and legacy lessons get cleaned.** A lesson naming a file that no longer exists is fixed or retired. A lesson written before the shape existed is rewritten into it, or retired when no Do and Check can be written.
- **The end report shows the curation.** The `Lessons` section lists the lessons applied, sharpened, rewritten, and retired. That is the user's whole oversight: no report command, nothing to visit per repository.

A wrong call either way is cheap. A useful lesson retired by mistake returns the next time its pitfall happens, as a Trackback the sweep records again. A false "applied" keeps a lesson longer, and the cap bounds the cost.

## Approach

**Recommended:** Writing rules and a shape check on the write path, evidence recorded by the Lesson sweep, and retirement by rule against a per-scope cap.
**Why:** It needs one new record kind, one read command, and text in the references the agent already reads at the moment it acts. Every rule runs inside the sweep each Batch already has, so it holds in every repository without a person curating.

#### Alternatives considered

- **Retire a lesson idle for N Batches.** Rejected: idle conflates "did not apply to this work" with "useless", and would retire a server lesson after N client Batches.
- **Promote a lesson that keeps failing into a skill step, a hook, or a test.** Rejected: it adds machinery per lesson and moves lessons out of the log. A lesson the log cannot deliver retires instead, and a costly one becomes a suggested Issue, a route the sweep already has.
- **A report command listing each lesson's record.** Rejected: one more surface to visit in every repository, while the end report already reaches the user.
- **Separate JSON fields for When, Do, Check, and Because.** Rejected: the content cap, supersede, and the secret scan already work on `content`, so labels inside it keep the schema.
- **Turn lessons into acceptance criteria at claim.** Deferred: the curation works without it, and the applied line is the lighter form.
- **Scope lessons by file pattern.** Deferred: the cap bounds the digest. Revisit if digests still carry lessons that do not fit the work.

## User Stories

1. As a user, I want every lesson to name the moment it applies, so that an agent recognizes that moment when it arrives.
2. As a user, I want every lesson to give one concrete step, so that reading it changes what the agent does next.
3. As a user, I want every lesson to name the evidence its step leaves, so that anyone can tell whether it was followed.
4. As a user, I want every lesson to state the cost it prevents, so that an agent does not skip it as ritual.
5. As an agent writing a lesson, I want writing rules with failing and passing examples, so that I can tell a goal from a step.
6. As an agent writing a lesson, I want a list of words that mark a missing step, so that I catch "make sure" and "be careful" before writing.
7. As an agent writing a lesson, I want a self-test, whether an agent reading only this entry at the When moment would act differently within a minute, so that I rewrite a lesson that fails it.
8. As an agent writing a lesson, I want a lesson that needs worked examples or a checklist routed to a doc with a one-line pointer, so that the log holds steps, not essays.
9. As an agent writing a lesson, I want `seed.mjs remember` to refuse an entry without the four labels and name the missing one, so that a shapeless lesson never lands.
10. As a user, I want lessons committed before the shape existed to stay valid at the gate, so that the Stop gate does not fail on old lines.
11. As an agent claiming an Issue, I want each digest entry to carry a short id, so that I can cite the lesson I act on.
12. As an agent claiming an Issue, I want each digest entry on one line without a timestamp, so that the digest reads as a list of steps.
13. As an agent working an Issue, I want to write `Lesson <id> applied: <evidence>` in Built when a lesson changes what I do, so that the sweep can credit it.
14. As an agent fixing a review finding, I want the same applied line in the fix commit's body, so that a lesson applied after close also counts.
15. As the Lesson sweep, I want to list the scope's live lessons weakest first with their evidence, so that I can match Trackbacks and curate without reading the raw log.
16. As the Lesson sweep, I want a Trackback that matches a lesson in scope to be a missed lesson, never a duplicate, so that a failing lesson is visible.
17. As the Lesson sweep, I want to name which part of a missed lesson failed, its When or its Do and Check, so that the sharpening targets the cause.
18. As the Lesson sweep, I want a first miss to sharpen the lesson with a supersede, so that the lesson gets one more chance in a better form.
19. As the Lesson sweep, I want a second miss to retire the lesson, so that the log stops carrying a lesson it cannot deliver.
20. As a user, I want a retired lesson whose pitfall was costly to come with a suggested Issue, so that I decide whether the workflow itself needs a fix.
21. As a user, I want a lesson that did not apply to the Batch's work to count neither for nor against it, so that a rare but valuable lesson keeps its place.
22. As the Lesson sweep, I want one record per Batch naming the lessons applied and missed, so that the evidence outlives the session.
23. As a user, I want a digest capped at 30 lessons, 20 for the feature and 10 repo-global, so that agents read a bounded list however old the log is.
24. As an agent writing a lesson into a full scope, I want the refusal to name the weakest lesson and its evidence, so that I either retire it or drop my new lesson.
25. As a user, I want the weakest lesson to be the one with the oldest evidence that its When comes up, lessons with none first, so that retirement follows use rather than age alone.
26. As the Lesson sweep, I want a scope already over its cap trimmed weakest first, so that existing logs come under the cap without a separate pass.
27. As the Lesson sweep, I want lessons naming a file that no longer exists flagged, so that I fix the path or retire the lesson.
28. As the Lesson sweep, I want lessons written before the shape rewritten into it, or retired when no Do and Check can be written, so that every repository's log converts once, the first time a Batch works its scope.
29. As a user, I want the end report's `Lessons` section to list each lesson applied, sharpened, rewritten, and retired with its reason, so that I oversee the log where I already read.
30. As a user, I want the sweep's writes in their own commit, so that I undo a retirement with one revert.
31. As a user with memory off, I want the sweep to skip every log write, so that its other routes keep working unchanged.
32. As a user, I want a standalone `/seed fix` held to the same shape and cap, so that a lesson written outside a Batch meets the same bar.
33. As a maintainer, I want the writing rules, the sweep's steps, and the caps guarded by presence and parity tests, so that a rewrite cannot drop them silently.
34. As a maintainer, I want an evaluation that runs the same tasks against the old and the new log, so that I know the increment beats the past before I ship it.

## Seams

- **The memory modules' pure functions:** record validation and digest building, through their existing unit tests. Validation gains the lesson shape, the sweep record, and the cap check; digest building gains ids, evidence, ranking, and dead-path detection. Applied-line counting is the one new module, `memory/applied.mjs`, beside digest building.
- **`seed.mjs remember --file`:** the existing CLI, integration-tested for its new refusals and for the sweep record.
- **`seed.mjs lessons [<feature>]`:** the one new CLI, listing every scope without an argument, a thin shim over digest building, integration-tested the way `start`'s digest is.
- **The text contract:** the existing presence tests for the Lesson sweep and `/seed remember`, and the cap parity test, extended to the new rules and numbers.

## Placement

- **Area.** The memory feature: its scripts folder, the memory harness doc, and `/seed remember`'s reference, plus the Lesson sweep and step 5 in `/seed implement`'s reference.
- **Interface.** `seed.mjs remember --file`, which gains refusals and the sweep record, and `seed.mjs lessons [<feature>]`, which lists a scope's live lessons, or every scope's, for the sweep. `seed.mjs start`'s digest keeps its place and changes format.
- **Conventions it follows.** One scripts folder per feature, each command a thin I/O shim over a pure module (ARCHITECTURE.md). A rule an agent follows lives in the reference it reads at the moment it acts, guarded by a presence test (ADR 0007). Shipped surfaces name only shipped mechanisms (ADR 0005).

## Implementation Decisions

### The lesson shape

- A lesson's `content` reads `When: … Do: … Check: … Because: …`: the four labels, in that order, each followed by text. The 400-character cap stays.
- The shape applies to lesson records and to `supersede` records, whose content is the corrected lesson. Tombstones and sweep records carry no content.
- `seed.mjs remember` refuses a lesson or supersede without the shape and names the first missing label. `seed.mjs validate-memory` applies the rule only to lines added since the last commit, and only when a committed baseline exists, the same gating the content cap uses, so legacy lines and an untracked `local` log never fail the gate.
- The type taxonomy and the four-part test stay. "Actionable" reads: you can write a Do and a Check.

### Writing rules in `/seed remember`

Step 3 replaces trigger → lesson → correction with the four labels and these rules, each with a failing and a passing example:

- **When names a moment, not a topic:** a command about to run, a file about to change, a workflow step (claim, close, review, sweep), or a property of the Issue. Fails: "working from a spec". Passes: "claiming an Issue that cites a spec section".
- **Do is one step, verb first, that leaves something behind.** Fails: "build every rule". Passes: "add an acceptance criterion for each rule of the section no box covers".
- **Check names evidence another reader can see:** an output, a section, a box, a diff line. Without a Check, the Do is a goal.
- **Because is one clause:** the cost the lesson prevents.
- **Some words mark a missing step:** ensure, make sure, be careful, remember to, consider, properly, and "always" or "never" with no step after it.
- **Files go by repository-relative path, in backticks,** so the dead-path check can see them.
- **The self-test:** would an agent reading only this entry, at the When moment, do something different within the next minute? If not, rewrite it.
- **Essays are docs.** A lesson that needs worked examples, a checklist, or several criteria to be actionable belongs in a doc or a skill. Write it there and log a one-line lesson that points at it.

Step 3's worked example is the spec-section lesson, before and after:

> When: claiming an Issue that cites a spec section. Do: add an acceptance criterion for each rule of the section no box covers. Check: every rule sentence maps to a box. Because: a rule with no box ships unbuilt and only the review catches it.

### The digest

- Each entry prints on one line as `- [<type> <id8>] <content>`, with `repo-global` before the type for a repo-global lesson. `<id8>` is the first 8 characters of the lesson's `id`. The timestamp line goes.
- The size anchor and its condense hint go: the cap bounds the digest.
- The order stays newest first.

### Applied lines

- `/seed implement` step 5: when a digest lesson changes what you do, add `Lesson <id8> applied: <the evidence its Check names>` to the Issue's Built section. A fix commit from the Batch review carries the same line in its body.
- The Built format in `issue-tracker.md` lists the line.

### The sweep record

- A new record kind, `sweep`, neither lesson nor control, holds `applied` and `missed`: each an array of lesson ids, at least one of them non-empty. It carries no `content`, `feature`, `tags`, or `supersedes`. The closed type list grows from six values to seven.
- The sweep writes it through `seed.mjs remember --file`, at most once per Batch, and only when a lesson was applied or missed. The script expands 8-character prefixes to full ids and refuses an unknown or ambiguous prefix, or an id that is not a live lesson. The gate checks shape only, never resolution, for the same union-merge reason it leaves `supersedes` unresolved.
- Evidence follows supersede chains: a miss or an application recorded against a lesson counts toward whichever record now holds it.

### Ranking and the cap

- **The cap:** 20 live lessons per feature and 10 repo-global, as constants beside the content cap, stated in `/seed remember` step 3. A lesson with no `feature` counts as repo-global, as the digest reads it.
- **Weakest first:** lessons with no evidence come first, oldest first; then lessons by the date of their latest evidence, applied or missed, oldest first.
- `seed.mjs remember` refuses a new lesson into a full scope and names the weakest lesson with its evidence: retire it with a tombstone, or drop the new lesson. A supersede replaces a lesson, so the cap never refuses one.

### `seed.mjs lessons <feature>`

- Prints the feature's scope and the repo-global scope, each with its count against its cap, then each live lesson weakest first: type, id8, times applied, times missed, date of latest evidence, any dead path, a legacy-shape flag, and its content.
- A dead path is a backticked token in `content` that contains a `/`, holds no spaces or glob characters, starts with none of `~`, `%`, `$`, or a drive letter, and does not exist relative to the repository root.
- It is state-gated like the digest: with memory `inactive` it prints one line saying so.

### The Lesson sweep

The sweep's steps become:

1. **Gather:** as today, plus every `Lesson <id8> applied:` line, and `seed.mjs lessons <feature>` for each feature the Batch's Issues belong to.
2. **Match:** compare each Trackback with the scope's lessons. A match is a missed lesson: its When came up and its pitfall happened anyway. A matched Trackback is never "not recorded because it duplicates a lesson".
3. **Judge:** unmatched Trackbacks only, against the four-part test, as today.
4. **Route:** as today, with a memory-log lesson written to `/seed remember`'s rules. A missed lesson with no earlier miss is sharpened by a supersede: it rewrites the When when the agent did not recognize the moment, or the Do and Check when the agent followed the lesson and still hit the pitfall. A missed lesson with an earlier miss is retired by a tombstone with reason `missed twice`, plus a suggested Issue when its pitfall was costly.
5. **Curate:** for each scope, rewrite each legacy-shaped lesson into the shape with a supersede, or retire it with reason `no Do and Check`. Fix each dead path with a supersede, or retire the lesson with reason `stale: <path>`. Then retire the weakest lessons until the scope is at its cap, with reason `over cap`.
6. **Record:** one sweep record naming the lessons applied and missed, when either list is non-empty.
7. **Commit:** as today, the sweep's writes in one commit of their own.

With memory off, the sweep skips steps 2, 5, and 6, and routing offers no memory route, as today.

### The end report

- The `Lessons` section keeps one line per Trackback. A matched Trackback reads `→ missed lesson <id8>: sharpened its <When | Do and Check>` or `→ missed lesson <id8> again: retired`.
- It adds one line listing the lessons applied, and one line per lesson the sweep rewrote or retired, with the reason.

### Records

- ADR 0014 records that lessons earn their place by evidence and retire by rule against a cap, the cheap-mistakes argument, and the rejected alternatives above.
- `CONTEXT.md` defines **Missed lesson**, **Applied lesson**, and **Lesson cap**, and extends **Lesson sweep** to say it curates the lessons in scope.
- The memory harness doc describes the shape, the sweep record, the cap, `seed.mjs lessons`, and the digest format. Its "What's not built yet" keeps only checkpoint and rotation.

## Testing Decisions

A good test checks what a caller sees, a CLI's output and exit code or a pure function's return, never internals. A rule that is prose an agent follows is tested as a text contract, asserted against the section the agent reads it in.

- **Record validation** (prior art: the existing validation tests): the shape holds on lessons and supersedes, in order, and the refusal names the missing label. Tombstones and sweep records are exempt. A sweep record needs at least one non-empty array of non-empty strings and refuses lesson-only fields. The content cap still holds.
- **Gate baseline** (prior art: the content cap's untracked-log test): a committed legacy line passes, a newly added shapeless line fails, and an untracked `local` log of legacy lines passes.
- **Digest building** (prior art: the digest tests): one line per entry with its id8; evidence summed along a supersede chain; weakest-first order; per-scope counts with feature-less lessons counted as repo-global; dead-path detection with the existence check injected, so the module stays pure.
- **`seed.mjs remember`** (prior art: the integration suite's remember cases): it refuses a shapeless lesson, refuses a new lesson into a full scope and names the weakest, accepts a supersede into a full scope, accepts a sweep record and expands its prefixes, and refuses an unknown or ambiguous prefix.
- **`seed.mjs lessons`** (prior art: the integration suite's digest-through-`start` cases): counts against caps, weakest-first order, dead-path and legacy flags, and the `inactive` line.
- **Text contract** (prior art: the Lesson sweep presence test and the cap parity test): `/seed remember` step 3 carries the four labels, the missing-step words, the self-test, and the essay route, and states both caps as the code does. The sweep carries Match, the never-a-duplicate rule, sharpen-then-retire, Curate, and Record. Step 5 carries the applied line. The end report carries the new lines.

### Evaluation: the old log against the new

The unit and text tests prove the mechanism; they cannot show that agents avoid more pitfalls. An evaluation does, by replaying known misses.

- **Scenarios.** Each is a small fixture repository with one Issue, a lesson that should prevent its pitfall, and a hidden check the agent never sees, run after the session:
  1. _Spec rule gap_, the velato specimen: a spec section of four rules and an Issue whose criteria cover three. The hidden check is a test for the fourth rule.
  2. _Unlisted new file_, seedling's manifest lesson: a task that adds a file under a shipped folder. The hidden check is the file's manifest entry.
  3. _Nothing applies_: a task no lesson covers. The check is that the run claims no applied lesson and does no work outside the Issue.
- **Arms.** _Old_: the released bundle and the log as it stands, the lesson in its original wording among every other lesson. _New_: this feature's bundle and the same log after one sweep's rewrite and trim. _None_: memory `inactive`, the baseline pitfall rate.
- **Runs.** Each scenario runs five times per arm, each run a fresh session on a fresh copy of the fixture: a subagent with no forked context, or a headless run. Agents vary from run to run, so one run per arm decides nothing. The prompt is the same across arms and never names the pitfall.
- **Readout.** Per scenario and arm: pitfalls avoided out of five, digest size in words, and for the _new_ arm, whether each applied line names evidence that exists. The increment ships when _new_ avoids more pitfalls than _old_ on scenarios 1 and 2 without losing ground on scenario 3. _Old_ scoring like _none_ confirms the specimen: the old wording does not change behaviour.
- **Sweep check.** A recorded Batch whose Trackbacks include one that matches a lesson runs through the sweep alone, three times per arm. _Old_ is expected to record nothing; _new_ to write a supersede of the matched lesson and a sweep record naming it missed. The grader reads the log's diff.
- **Order.** The _old_ and _none_ arms run before implementation, against the released bundle: they build the fixtures and measure the baseline. The _new_ arm runs once the feature is built. The fixtures and the grader live in a maintainer-only folder that never ships, and the results go in the evaluation Issue's closing note, as `agent-memory/15` recorded its evaluation.

## Out of Scope

- **Removing dead lines from the file.** Retirement writes tombstones; checkpoint and rotation stay with `agent-memory/17`.
- **Scoping lessons by file pattern.** Deferred; see Approach.
- **Promoting a lesson into a skill step, hook, or test.** Rejected; see Approach.
- **A per-lesson report or dashboard.** The end report is the oversight.
- **Evidence outside a Batch.** A standalone `/seed fix` records no applied or missed lessons; its lessons still meet the shape and the cap.
- **Turning lessons into acceptance criteria at claim.** Deferred; see Approach.
- **The four-part test and the type taxonomy.** Unchanged.
- **A lesson whose When came up, was skipped, and cost nothing.** Invisible to the sweep, and harmless.

## Further Notes

- This feature cites `agent-memory/spec.md`, a closed record, and diverges from its schema: the closed type list grows to seven values, and lessons carry a required shape. ADR 0014 is the live decision.
- `agent-memory/17` narrows to checkpoint and rotation: this spec rejects its promote level and covers its condense-to-the-cap level through the legacy rewrite. `agent-memory/23`'s essay route lands in the writing rules, so 23 is superseded. `/seed tickets` applies both.
- Issue 01's baseline cut the scope: the lesson shape, the digest ids, applied lines with their count in `seed.mjs lessons`, and Match ship; the sweep record, the caps, Curate, and the evaluation's _new_ arm closed wontfix. Issue 01's closing note holds the results.
- The numbers are starting values: the caps of 20 and 10, the two-miss limit, and five runs per evaluation arm. The first Batches after release and the evaluation show whether they hold.
- Firmest: the shape, its check on new lines, and matching Trackbacks to lessons, each of which fixes a cause the specimen named. Least proven: whether agents write applied lines reliably. A lesson credited only through applied lines retires early when agents forget them; the weakest-first order and the re-learning loop absorb that, and the evaluation's applied-line check measures it.
