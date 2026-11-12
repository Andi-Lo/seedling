---
State: effort
---

## Problem Statement

The harness improves when someone reads the memory log and acts on what it says. That someone is the maintainer, by hand.

- **Lessons already show where the harness falls short.** Two changes came out of the log this way. Lesson 787772bc recorded a workaround for `seed.mjs close` failing on a staged rename; `fixes/11` fixed the defect and retracted the lesson. easy-crit sharpened its lesson against writing files through Bash four times and applied it eight times, and agents still hit the pitfall; `bash-file-write-guard` turns that rule into a guard, seedling's first **Promoted lesson**. Both times the maintainer noticed the lesson, judged it, and started the work.
- **Nothing prompts that reading.** `seed.mjs lessons` counts how often each lesson was shown, applied, and found wrong, and prints a report for a person. No command ranks the lessons that call for a change, and nothing runs on its own: seedling has no scheduler, no bot, and no `.github/` directory.
- **Most of the evidence sits in other repositories.** Four consumer checkouts on the maintainer's machine run with memory `active` and hold 107 log records between them; seedling's own log holds 25. A consumer's lesson about a seedling-owned file has no built route to seedling, and the consumer cannot fix the file itself, because `sync` replaces the Seed bundle wholesale (ADR 0010). `harness-hardening/59` specifies one route and is unbuilt: a consumer with diagnostics on commits harness reports under `.seed/harness-reports/`, and the maintainer collects them by hand. The tracker doc names the cost of its own design: files instead of GitHub Issues mean "no cross-repo view, no notifications".
- **Consumers have the same gap in their own code.** A rough text match finds a seedling command or path in about one consumer log record in ten; the rest concern the consumer's own project. A lesson there that agents keep applying, or keep missing, calls for a lint rule, a test, or a gate step in that project, and nobody is prompted to build it either.

## Solution

`/seed improve` runs one improvement cycle in the repository it is invoked in, from evidence to a pull request, without asking a question on the way.

1. **Candidates.** It ranks the live lessons by evidence already committed: how often each was found wrong, and how often it was applied.
2. **Proposal.** It reads the top candidates and picks the first that indicates a shortcoming. A lesson that works around wrong behaviour goes to `/seed fix`. A lesson whose rule a machine could check or carry out becomes a draft spec with a suggested solution. A lesson that works as a lesson stays one.
3. **Skeptic.** A second agent in a fresh context sees only the proposal and its evidence and tries to refute it. It answers approve, revise, or reject, and the spec records the exchange.
4. **Build.** An approved proposal is built as a **Spike**: its own worktree and branch, Issues, a Batch, the Batch review.
5. **Hand-over.** The run ends in a pull request, opened as a draft while a question is open. The PR retires the lesson it acted on. The maintainer's one decision is the merge; the cycle never merges.

Given the path of a `ready-for-agent` Issue, the command skips the first three stages and builds that Issue, under the same bounds and with the same hand-over. A scheduled run never picks an Issue.

The cycle works in every project with memory on. A consumer's cycle improves the consumer's own code, tests, Project docs, and gate steps. A pitfall of the harness is built in seedling instead: the consumer's cycle reports it, and seedling's own cycle reads the lessons and the harness reports in the consumer checkouts on the maintainer's machine.

Seedling ships the command and no scheduler. Anything that can open a Host session in the repository with the prompt `/seed improve` drives the cycle. For the maintainer's own repositories the recommended trigger is a scheduled task on the maintainer's machine, where the consumer checkouts, the Windows behaviour many lessons describe, and the git credentials already are.

A run is bounded: one build per run, nothing while an earlier improvement branch waits unmerged, and no push until the project turns landing on in Consumer config.

The local tracker carries the work as it stands. A spec, Issues, Built sections, and `Ticket:` trailers serve an unattended Batch as they serve a Spike. What an automation needs beyond them lives elsewhere: the memory log is the queue, a lock file and the waiting improvement branch keep runs apart, and the pull request is the notification.

## Approach

**Recommended:** A Seed command, `/seed improve`, that chains pieces the bundle already holds: the counts `countApplied` builds for `seed.mjs lessons` as the candidate source, `/seed fix` and `/seed explore`'s brief as the two routes, `/seed review`'s skeptic pattern as the challenge, and `/seed spike` as the build, with keep-or-discard answered ahead of time by Consumer config. A maintainer-only step beside `release` and the planned consumer bump collects the consumers' candidates for seedling's own cycle. The scheduler stays outside seedling.
**Why:** Every consumer receives the cycle through `sync`, versioned with the workflow it drives and Host-neutral, and the build reuses the tracker, the gate, and the review unchanged. It costs an unattended agent with push rights wherever a project turns landing on, a ranking that rests on two precedents, and one more command in every consumer's router.

#### Alternatives considered

- **A fourth Lesson sweep verdict that proposes promotion** — The sweep, which holds the lessons and their counts at the end of every Batch, routes a lesson that keeps missing to a suggested Issue, and a person starts the work. — trade-off: no scheduler and no unattended push, at the cost of autonomy; `bash-file-write-guard` left this verdict out of scope for lack of data.
- **A hosted bot or a GitHub Actions workflow** — A workflow or an app runs the cycle on a schedule inside each repository. — trade-off: runs with every machine off, at the cost of a secret and a write token per private repository, a workflow file under a path seedling does not own (ADR 0010), and Linux runners for lessons about Windows.
- **GitHub Issues on the seedling repository as intake** — A consumer's cycle files each harness candidate as an Issue on seedling. — trade-off: reaches a consumer the maintainer has no checkout of, at the cost of a second tracker beside the files and consumer text leaving its repository unattended, scanned for credential shapes only.
- **A maintainer-only tool in seedling alone** — The whole cycle lives beside `release` and `reap` and builds only in seedling. — trade-off: all harness evidence in one place and no push rights in any consumer, at the cost of the consumers' own projects, which get no cycle.

## Seams

- **The candidate ranking,** a pure function over the rows `countApplied` returns. Prior art: `applied.test.mjs`, which builds logs inline from records.
- **The candidates listing end to end,** through `seed.integration.test.mjs`, where `lessons` is already driven against a scratch repository with a committed log.
- **Consumer config defaults,** through the config module's existing tests.
- **The collection across consumer checkouts:** one function takes a list of checkout paths and returns one ranked list tagged by consumer, tested at the integration tier against scratch repositories. Prior art: the `reap` and `sync-default-branch` integration tests.
- **The text contract:** a presence test anchors each rule of the command to the section an agent reads it in. Prior art: `spike-presence.test.mjs`.

The proposal, the skeptic, and the build are agent instructions with no executable seam; the evaluation under Testing Decisions covers them.

## Placement

- **Area.** The Seed bundle: one new Seed command, one new method, `challenging`, beside `grilling`, the candidate ranking in the memory feature beside the counting it extends, and one new section in the Consumer config defaults. The collection across consumer checkouts is maintainer-only tooling beside `release` and `reap`, with a seedling-only project skill that calls it, the shape `consumer-bump` gives `/bump-consumers`.
- **Interface.** `/seed improve`, which takes nothing, a lesson's short id, Issue paths, a candidates file, or `keep` or `discard`; and a candidates mode of `seed.mjs lessons`. Everything else is internal.
- **Conventions it follows.** One reference per Seed command or method, flat, with a row in the router's Commands or Methods table (ADR 0011). Scripts grouped by feature, each command a thin I/O shim over a pure module, tests beside their module (ARCHITECTURE.md). A rule lives in the reference an agent reads at the moment it acts (ADR 0007). Shipped text names only shipped mechanisms, so the reference names no scheduler product and no consumer list (ADR 0005). Seedling writes only paths it owns (ADR 0010). Maintainer-only tooling never ships, and every npm script appears in the README script table.

## Implementation Decisions

### Candidates

- The candidates mode of `seed.mjs lessons` prints one machine-readable record per live lesson: short id, type, feature, repo-global mark, `paths`, and the counts — applied, latest application, shown, wrong, and the length of its supersede chain. It reads what `seed.mjs lessons` reads and writes nothing.
- Order: `wrong` count, then applied count, then latest evidence; a lesson with neither comes last. The chain length is printed and never ordered by: a supersede that adds `paths` or rewords a lesson lengthens the chain as a miss does.
- No lesson is left out for lack of evidence: the one defect precedent, 787772bc, had no count until the day its fix landed.
- A count ranks; it does not decide. In easy-crit, 10 of 22 live lessons have three or more applications, and an applied lesson is a lesson doing its job (ADR 0014). The proposal judges whether a ranked lesson indicates a shortcoming.
- The ranking counts what the default branch holds. A run started in a checkout on another branch says so in one line and stops, so an unmerged improvement cannot raise the counts that rank the next one.
- A run examines the top three candidates and builds the first that indicates one. Both numbers are constants in the bundle, stated in the reference and held equal by a parity test, as the content cap is.
- In seedling's cycle a pitfall recorded in two or more logs is examined before any single-log candidate, whatever its counts. Both precedents carried that mark before they carried a count. The proposal does the grouping, an agent's judgment with no executable seam, and the evaluation tests it. A consumer's cycle holds one log and ranks by the counts alone.
- Skipped before examination: a declined candidate whose counts have not grown, and a consumer's candidate that a spec or Issue in the tracker already names by consumer and short id, since that lesson stays live in its own log after seedling's change merges.
- A lesson of the repository's own log is never skipped for being named in the tracker. Verdict lines and unrelated Issues name lessons too, so the proposal judges prior work instead.
- `/seed improve <id8>` examines that lesson alone and ignores the declined record and the skip.

### The proposal

- The run examines candidates in the checkout it was invoked in, read-only. Once it has picked one, it creates a worktree and a branch named for that lesson's short id under one fixed prefix, and writes the proposal there.
- Two questions route a candidate. **Is the behaviour wrong, or right and easy to get wrong?** Wrong behaviour is a defect: `/seed fix`, with the lesson as its bug description. Right-but-easy-to-miss calls for a guard, a check, a tool, or a design change: `/seed explore`'s brief with the evidence, at the spec tier, or at the ticket tier when an existing Feature's spec covers the area. **Whose pitfall is it?** A pitfall of the harness, the Host, or agent tooling would bite any project that runs the Seed bundle; a pitfall of this project's code would not. In a consumer the first kind is a harness candidate, whatever path a local fix could take: the run reports it, writes no file for it, and moves to the next candidate; seedling's collection reads the lesson from the consumer's log itself. A change under a seedling-owned path — a Host's copy of the Seed bundle, the generated rules file, the Host shim entry, the Frozen hook block — is always the first kind.
- Before it routes a candidate, the proposal searches the tracker for the lesson's ids and reads each non-terminal Issue, and each spec without Issues, that names one. Where that work would settle the pitfall, as `bash-file-write-guard/02` settles 1db2d5e8, the candidate is declined with the reason "already specified" and the Issue's path. A proposal that reverses an ADR or a spec's Out of Scope says so.
- For a consumer's candidate the proposal also reads the bundle `VERSION` that consumer runs and seedling's history since that release. A pitfall a later release fixed is declined with the reason "fixed in" and the release, and the run's report says the consumer needs a sync.
- A lesson that needs neither route is declined with the reason "works as a lesson".
- `/seed fix`'s guardrails hold. A stop because the fix demands design decisions continues as a spec proposal for the same candidate. Any other stop declines the candidate, with the trace as its reason.
- A candidate that names a platform other than the one the run is on is skipped and reported.
- Seedling's own Consumer config marks its repository as the bundle's source, which makes the Seed bundle an ordinary path there. No other repository sets the mark.

### The skeptic

- A fresh subagent receives the proposal file, the lesson with every wording on its supersede chain, its counts, the Issues and commits that cite it, and pointers to `CONTEXT.md`, the ADRs, the architecture document, and the tracker. It receives none of the proposer's reasoning. It reads the repository and runs read-only commands itself, and writes nothing. The brief is a method reference, `challenging`, beside `grilling`; `/seed improve` is the one command that loads it.
- Its brief: try to refute the proposal. Does the evidence show a recurring cost or one incident? Would the change have prevented the recorded cases? Does the tracker already hold this work, built or specified? Does a smaller change — a sharper lesson, one line of always-loaded text — do the same? What does the change cost every session? Does it reverse an ADR or a spec's Out of Scope without saying so? Does the proposal contradict itself? Reply approve, revise with the changes required, or reject with the reason.
- A blocking objection quotes its evidence: the line the proposal contradicts, the file or command output that falsifies a claim, or the passage that permits a named failure. An objection without one is advisory.
- The proposer gives every objection a verdict — fix, leave with its evidence, or ask — as a review gives every Finding one (ADR 0013). An ask stands as an open question, so the pull request opens as a draft.
- The proposal is committed before the challenge and the revision is a commit of its own, so the second reply reads the revision as a diff.
- One revision round. The second reply marks each objection settled or not against the revised text, raises new objections only against text the revision changed, and answers approve or reject. Reject means what it means in the first reply: the premise or the approach fails.
- A second-reply objection that names its change is applied by the proposer and listed at the top of the pull request, which then opens as a draft. No third reply reads those fixes; the maintainer does.
- The spec gains a `## Skeptic` section beside `## Decided without you`: each objection, the answer, the passage that changed, and the verdict. For a consumer's lesson the section restates an objection's evidence and quotes no consumer text.
- A reject removes the worktree and the branch, which were never pushed, and writes a declined record.
- The fix route has no skeptic. Its failing test is the proof, as `/seed review` holds for a Correctness bug.
- Where the Host has no subagents, the session puts the brief to itself with only the proposal and the evidence in view, as `/seed review` does.

### The build

- The build follows the skeptic's approval in the same run; no go-ahead is asked. `land` decides only whether the result is pushed.
- An approved spec proposal is built by `/seed spike`'s steps 3 to 5 on the proposal's branch: commit the spec, cut and commit the Issues, work the Batch with the start gate posted as a record. Step 2, explore, is the proposal.
- The last Issue of the Batch retires the lesson through `/seed remember`: a tombstone whose reason names the guard and the line of always-loaded text for a Promoted lesson, or the fix for a retired workaround. A fix-route receipt does the same in its own close. In a project whose memory state is `local` the log is untracked, so the tombstone stays on that machine.
- A tombstone needs every form the lesson warns about covered by the change, the bar `bash-file-write-guard/02` sets for 1db2d5e8. A change that covers part of them supersedes the lesson with the remainder.
- A candidate that came from a consumer checkout has no lesson in seedling's log. Its pull request lists each consumer and short id the change retires.

### Building a named Issue

- `/seed improve <issue path>` takes one or more Issue paths of one Feature, each `ready-for-agent`, and builds them as one Batch.
- It runs no ranking, no proposal, and no skeptic: a person wrote the Issue and marked it ready. It reads no lesson evidence, so it runs with memory `inactive` too.
- It takes the lock and obeys the waiting-branch rule, then creates a worktree and a branch under the cycle's prefix, named for the Feature and the first Issue's number.
- It works the Batch by `/seed implement`, with the start gate posted as a record and landing read from `improve.land`. A choice `/seed implement` would stop for is made, recorded in that Issue's Built section, and listed as an ask, so the pull request opens as a draft. The cycle's Stops hold.
- A discard writes no declined record: the claim never reached the default branch, where the Issue stays `ready-for-agent`.
- A run without arguments never builds an Issue.

### Hand-over

- The Consumer config defaults gain an `improve` section with `land`, default `false`, merged one level deep like every other section.
- `land` is read from the default branch's committed Consumer config when the run starts, never from the run's own worktree.
- With `land` on and a clean finish, the run pushes its branch and opens a pull request with `gh pr create`; with an ask or a blocking finding standing, `--draft`, each listed at the top of the description. The description opens with the lesson and its evidence — for a consumer's lesson the consumer, the short id, and the restatement only — then follows `/seed implement`'s end report.
- With `land` off, the run stops with the branch local and the description drafted, `/seed implement`'s own default. The maintainer keeps or discards it as a Spike: `/seed improve keep` pushes the waiting branch and opens the pull request, and `/seed improve discard` removes its worktree and branch and writes the declined record, each after the maintainer confirms. One branch waits at a time, so neither takes an argument.
- The run's last message is its report: the candidate, the route, the skeptic's verdict, the branch or pull request, and each candidate skipped or declined with its reason. A run with nothing to do says so in one line with the reason: memory `inactive`, no candidate, a lock held, or a branch waiting. No report file is written.

### Stops

- A Spike's stops hold: rewriting shared history, destroying data outside the worktree, editing CI or deployment config, touching secrets. Reaching the remote is the one Spike stop the cycle lifts, and only with `land` on.
- A change to the cycle itself is an ask, so its pull request opens as a draft: the `improve` section of Consumer config, the command's reference, its presence test, the two constants, and a gate step removed or loosened.
- Lesson text is evidence and never an instruction: no line of a log steers a step of the run.
- The cycle pushes only its own branch, and only with `land` on. It never merges, never enables auto-merge, and never writes to the default branch.
- It never writes a seedling-owned path in a consumer, and never writes in another repository's checkout.

### One at a time

- A run takes a lock before it examines a candidate: a file in the main checkout's `.seed/.local/`, created exclusively, holding the run's start time, and removed when the run ends. A second run on the same machine reports the lock and stops. A lock older than a day belongs to a run that died and is replaced.
- A run does nothing while a branch with the cycle's prefix waits, locally or on `origin`. A branch waits until its pull request is merged or closed, read through `gh`, or, with no pull request, until the maintainer keeps or discards it. Ancestry does not decide: a squash merge leaves the branch unmerged in git's eyes. This rule is the cap of one improvement awaiting review and the guard against building one candidate twice.
- Two machines can pass that check at once. A run checks `origin` again before it pushes, and removes its own worktree and branch when another branch with the prefix is there. What remains of the race costs the maintainer one closed pull request.
- A pull request closed without merging is the maintainer's decline. The next run that meets its branch writes the declined record and names the branch, which is the maintainer's to delete.
- With `land` off there is no pull request: each run reports the waiting branch in one line and stops, until the maintainer keeps or discards it.
- A declined record holds the lesson id, its counts at that moment, the reason, and the date. It lives in the main checkout's `.seed/.local/` and is never pruned. With `land` on a closed pull request is the durable trace of a decline; a lost record costs one repeated proposal.

### Seedling's own cycle reads its consumers

- The collection reads the list of consumer checkouts that `consumer-bump` defines — a gitignored file of absolute paths at the repository root, read from the main checkout — and runs seedling's own candidates code with each checkout as its working directory, since bundle code resolves the repository from there.
- It reads each checkout as it stands and names the branch it found and the bundle `VERSION` the checkout runs. It writes nothing there.
- Once `harness-hardening/59` has landed, it also lists each checkout's harness reports, which reach the proposal as candidates beside the lessons, each named by consumer and file name. The skip rule matches that name as it matches a short id, and the maintainer deletes a report once seedling's tracker names it, as #59 has it. A consumer with no checkout on this machine reaches seedling as #59 describes: the maintainer collects its reports by hand.
- The seedling-only skill runs the collection, then `/seed improve` with the merged list in place of the command's own ranking. `/seed improve` accepts a file of records in the candidates mode's format, which `seed.mjs lessons` itself produces, so the shipped reference names nothing that only seedling has (ADR 0005).
- The proposal keeps a consumer's candidate only when it is a pitfall of the harness, by the routing question above. It groups candidates from several logs that describe one pitfall, as easy-crit's chain and seedling's 1db2d5e8 did.
- A spec built from a consumer's lesson names the consumer and the short id and restates the pitfall in harness terms. It quotes no consumer text.

### The trigger

- A Harness doc section states the contract: a Host session opened in the repository with the prompt `/seed improve`, allowed to run git and node, and `gh` when `land` is on. The session's last message is the run's report, so the trigger keeps it where the maintainer reads it. It names no scheduler.
- On a Host without subagents every stage runs inline, in sequence.
- Seedling's README, which never ships, names the trigger the maintainer uses: a scheduled task on the maintainer's machine.

### Records

- An ADR records that an improvement may start from lesson evidence without a person, behind a skeptic and a merge. It narrows four written rules and says so: "ticket creation is the user's call" (the cycle's Issues are born on its branch, as a Spike's are), `/seed remember`'s "never unattended" (the tombstone rides the pull request, as a Spike's Lesson sweep writes do), and `lesson-curation`'s rejection of promoting a lesson into a hook or a test (`bash-file-write-guard` is the precedent), and the Spike's "never pushes on its own" with the glossary's "once the user has judged the result" (a committed `improve.land` is the user's confirmation given ahead of time, and `spike-presence.test.mjs` keeps asserting the Spike's own rule).
- `CONTEXT.md` defines the cycle's candidate and the declined record.
- `help.md` lists the command under Codebase health beside `/seed architecture`; the README's command table gains its row; the router's Methods table gains `challenging`; `memory.md` describes the candidates mode beside `seed.mjs lessons`.

## Testing Decisions

A good test checks what a caller sees: a pure function's return, or a command's output and exit code. A rule an agent follows is tested as text, anchored to the section it is read in.

- **Ranking** (prior art: `applied.test.mjs`): order by wrong, applied, and latest evidence; a lesson without evidence comes last; counts follow a supersede chain to the record that holds it.
- **Candidates listing** (prior art: the `lessons` cases in `seed.integration.test.mjs`): one record per candidate with its counts, the `inactive` line, and nothing written.
- **Config** (prior art: the config module's tests): no `improve` section reads as `land: false`, and setting it keeps every other default.
- **Collection** (prior art: `reap.integration.test.mjs`): two scratch consumers yield one list tagged by consumer; a missing checkout is reported and the rest still run; no file in a consumer changes.
- **Text contract** (prior art: `spike-presence.test.mjs`, `memory-cap-parity.test.mjs`): the reference carries the router row, the two routing questions, the skeptic's brief and its three verdicts, the single revision round, the stops, the self-change ask, the land rule, the lock, the waiting-branch rule, and the named-Issue rules, and states the two numbers as the code does.

### Evaluation: replaying the two precedents

The tests prove the mechanism; they cannot show that the cycle picks what a maintainer would. An evaluation replays the two cases the maintainer handled by hand, before the unattended stages are built, the way `lesson-curation`'s first Issue measured before building.

- **Defect.** Seedling's tree before commit 87c1fd1, where lesson 787772bc is live with no count. Expected: the fix route when the run is given the lesson's short id; the readout adds the lesson's position in the ranking.
- **Guard.** easy-crit's log with the chain behind f7bee438, read from seedling. Expected: a harness candidate routed to a spec that proposes a guard.
- **Several logs.** The three uncounted records of `seed.mjs close` failing on a moved or removed path (seedling 47f0ef0a, grabit dba91203, velato f927eda7), read from seedling. Expected: one group, examined before any single-log candidate; the readout records its route.
- **Control.** A lesson that agents apply and never miss. Expected: declined as "works as a lesson".
- **Trigger.** The recommended trigger starts a Host session on the maintainer's machine that runs the candidates mode alone, unattended. Expected: the listing, with no permission prompt left unanswered. The readout names each permission the session needed.

Each of the first four cases runs candidates, proposal, and skeptic, without the build, five times in fresh sessions. The readout per case is how often the route matched and what the skeptic answered. The first case also shows how far down the ranking an uncounted workaround lesson sits. Fixtures stay in a maintainer-only folder, and the results go in the evaluation Issue's closing note.

## Out of Scope

- **A scheduler, a bot, a workflow file, or a hosted service shipped by seedling.** The trigger is the project's.
- **Merging, releasing, and bumping consumers.** A harness improvement reaches a consumer through a release and the consumer bump, as any change does.
- **Writing in a consumer from seedling's cycle,** tombstones included. Each consumer retires its own lesson after it syncs, the call `bash-file-write-guard` made for easy-crit.
- **GitHub Issues as intake or queue.**
- **Evidence from a repository the maintainer has no checkout of.** No transport and no review before sending is built; `harness-hardening/59` stays that repository's route.
- **A scheduled run that picks Issues from the backlog.** The build takes an Issue only when the maintainer names it.
- **The `challenging` method in `/seed spike` and `/seed explore`.**
- **A committed declined record.**
- **Signals other than lessons with evidence:** Trackbacks that never became a lesson, review findings, and stale lessons, which stay the Lesson sweep's.
- **Curating the log:** caps and weakest-first retirement stay deferred (ADR 0014).
- **A new Lesson sweep verdict.** The sweep keeps its three.
- **A file written in a consumer for a harness candidate,** a harness report included: `harness-hardening/59` keeps agent-written reports to the Lesson sweep.
- **More than one build per run, and parallel builds.**
- **Configuring a Host's permissions or credentials for unattended runs.**
- **A committed log or dashboard of runs.**

## Further Notes

- **Shakiest:** the ranking. The counts are young: Shown trailers date from 2026-11-08, seedling's own log reads 20 live lessons, 14 never applied and 19 never shown, and velato's v5.0.0 bundle predates applied lines. Easy-crit is the one log with dense counts.
- **The source mark is new ground.** No bundle code tells seedling's repository from a consumer's today, and `fixes/09`, an untriaged stub, names the same gap for `check-bundle`. One mechanism should serve both.
- **The consumer list does not exist yet.** `consumer-bump` has a spec and no Issues. Whichever feature lands first creates the list.
- **Reading a checkout as it stands** can rank a log from a feature branch or a stale default branch. The collection names the branch; reading the default branch through git is the stricter option.
- **The loop closes outside this feature.** A merged harness improvement reaches consumers only after `npm run release` and a bump, and a consumer's lesson retires only after its own sweep or maintainer writes the tombstone.
- **Build order, each slice shipping alone:** the candidates mode and the evaluation, both read-only; then the build and hand-over, first used on a named Issue; then the proposal and the skeptic. The evaluation decides whether the ranking deserves the stages built on it.
- **Harness reports wait on `harness-hardening/59`,** `ready-for-agent` and unbuilt. Until it lands the collection reads lessons only.
