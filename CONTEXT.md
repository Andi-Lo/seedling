# Seedling

This repo's own domain is its `.seed/` issue-tracking tooling — the markdown-file issue tracker and its generator/UI, not an external product.

## Language

**Feature**:
A directory under `.seed/issues/<feature-slug>/` grouping related issue files (`issues/NN-<slug>.md`) plus an optional `spec.md`. The unit both `INDEX.md` and the `seed-ui` web app roll status up by.
_Avoid_: Epic, project, initiative — all used loosely for the same concept; "feature" is the canonical term because it's what the code (`seed-index.mjs`, `data.json`'s `feature` field) already calls it.

**State**:
A `State:` frontmatter field on a Feature's `spec.md`, one of two values: **Effort** or **Area**, written once at founding and never rewritten. Sealing is always computed from the `Status:` of an Effort's Issues, at index time.

**Effort**:
A State value: a bounded batch of Issues, grilled together from one spec. Seals once every Issue is terminal, and moves under INDEX.md's `## Done`.

**Area**:
A State value: a perennial Feature that keeps absorbing new Issues indefinitely and stays out of `## Done`, however caught-up its Issue list looks at any moment. Exists to remove the pressure to fork a near-duplicate sibling Feature (`harness-improvements`, `harness-optimization`, …) just because the existing one currently reads 100% done.

**Spec**:
The `spec.md` file written at a Feature's founding — problem, solution, decisions made, and what was rejected, with reasons. Immutable once written, like a closed Issue; see `.claude/skills/seed/docs/tracker-internals.md`'s "Records are immutable" for how a later Issue may diverge from it.
_Avoid_: PRD — same concept; "spec" is what `/to-spec`/`/grill-with-docs` and the code already call it.

**Issue**:
A single ticket file, `.seed/issues/<feature-slug>/issues/NN-<slug>.md`, with `Title`/`Status`/`Blocked by` frontmatter. Belongs to exactly one Feature.

**Draft**:
An Issue-shaped file under `.seed/issues/drafts/`, captured with zero decisions (title only) via `seed:draft`. Exempt from the tracker's lifecycle — never claimed, closed, or referenced by a `Ticket:` trailer — and deleted freely. Its only purpose is disposable scratch input to `/explore-spec` or `/grill-with-docs`; once read, nothing links back to it.
_Avoid_: Seedbed — ADR 0006 keeps metaphor out of mechanism names. Intake and inbox are the noun class that ADR endorses; "Draft" won over them on taste, not on the rule.

## Relationships

- A **Feature** contains one or more **Issues**.
- An **Issue** may be **Blocked by** one or more other Issues, tracked as free text in its `Blocked by` frontmatter field.
- A **Draft** belongs to no **Feature**. When it seeds a grill, the resulting **Feature**/**Issue** carries no reference back to it.
- A **Feature** carries exactly one **State** — **Effort** or **Area** — or none, if its `spec.md` predates this field or it has no `spec.md` at all (e.g. a wayfinder-shaped Feature with only `map.md`).
- A **Feature** has at most one **Spec**, written once at founding — the full immutability rule lives in `.claude/skills/seed/docs/tracker-internals.md`.

## Flagged ambiguities

- "epic" was used to mean the same grouping as **Feature** (a `.seed/issues/<feature-slug>/` directory) — resolved: use **Feature**, since that's the term already load-bearing in code (`seed-tracker.mjs`, `data.json`).
- "cue" was used for the same thing as a **Write-seam nudge** while drafting the memory write-trigger work — resolved: use **Write-seam nudge**, since that is the term ticket 14 and `agent-memory/spec.md` already carry.
- An **Issue**'s `NN` number is scoped to its own **Feature** directory, not globally unique across the tracker — two different Features both have a "#01". Sorting or displaying issues "by number" across Features only makes sense grouped by Feature first, then by number within it.
- A **Draft** looks like an **Issue** (same frontmatter shape, lives under `.seed/issues/`) but is not one — tracker-lifecycle ticket 02 originally framed it as "the no-grill lane into an area," implying the same lifecycle and a promote-with-linkage step. Resolved 2026-08-31 in favor of the definition above: disposable scratch input, no lifecycle, no linkage.
- `harness-hardening` was assumed **Effort** ("sealed" — 30 of 31 Issues terminal) when tracker-lifecycle ticket 03 was first drafted; resolved 2026-08-31 as **Area** instead, once a new Issue was added after it had already read 100% done. Judge a Feature's **State** by its actual Issue flow, not by what its _name_ implies.

**Skill**:
A directory under `skills/<skill-name>/` containing a `SKILL.md` and any bundled resources, shipped into a consumer's `.claude/skills/` by `apply`. Seedling owns skill _content_, not just a mechanism for fetching it — a skill is versioned, tested, and released with the harness it drives, on the same footing as a hook or a tracker script.
_Avoid_: Prompt, command, agent — a Skill is none of these; `.claude/agents/` holds subagent definitions and is a separate concern.

**Harness-coupled Skill**:
A Skill that reads or writes something seedling defines — `.seed/` paths, the `Status:` vocabulary, `.claude/skills/seed/docs/`, or the quality gates. Distinguished from a Skill that merely ships alongside them (`tdd`, `clean-code`), which has no opinion about this repo's conventions. Only harness-coupled Skills can go stale when seedling changes; both kinds ship.
_Avoid_: Core skill, workflow skill — both were used loosely for the same idea; the coupling test ("does it reference something seedling creates?") is the one that decides what the contract test must check.

## Relationships (skills)

- The harness ships a **Skill set** — the transitive closure of every Skill that a **Harness-coupled Skill** invokes, so no shipped Skill references one that is absent.

**Closure note**:
Information recorded when an **Issue** is closed that did not exist when its implementation was written — a deliberate deviation from what the Issue asked for, or verification evidence gathered afterwards. Rare: 3 of this repo's first 24 Issues carried one. A Closure note is a single concept with two surfaces — it is written into the Issue's `## Comments` section _and_ splits the closing commit away from the implementation commit. An ordinary closure has neither.
_Avoid_: Comment — `## Comments` is where a Closure note is stored, not what it is; treating the heading as the concept is what made "should I write Comments?" and "should I split the commit?" look like two unrelated decisions.

## Relationships (closure)

- Closing an **Issue** bundles its status change into the implementation commit, unless the closure carries a **Closure note**, which splits it.

**Write-seam nudge**:
One sentence of Skill instruction, placed at a seam in the pipeline, asking the agent to weigh whether the work just done left a lesson worth recording through `/remember`. Never a hook and never an unattended write — the judgment it asks for is exactly what a hook cannot make, which is why it lives in Skill text. A **Close-out nudge** sits where a Skill says the work is done; a **Stop-point nudge** sits where a Skill says to stop, abandon, or escalate.
_Avoid_: Cue, prompt, reminder — "nudge" is the term already load-bearing in the tracker (`14-write-seam-nudges-in-implement-and-fix.md`) and in `agent-memory/spec.md`.

**Repo-global lesson**:
A memory-log entry tagged `feature: "*"` — one whose truth belongs to the repository, not to the feature that found it. Earned by a single test: would this still be true in a repo that never had this feature? A Windows newline trap passes; a quirk of one module's API does not. Never the fallback for "no ticket claimed" — an agent with no claim names the area it worked in, or the `fixes` catch-all.
_Avoid_: Global memory, shared lesson — "repo-global" says what the scope actually is, and the memory log is per-project already, so "global" alone is ambiguous.

**Missed lesson**:
A lesson the agent had in front of it that a **Trackback** matches: its When came up and its pitfall happened anyway. The **Lesson sweep** sharpens it with a supersede instead of calling the Trackback a duplicate.
_Avoid_: Duplicate lesson — the Trackback is evidence the lesson failed, not a second copy of it.

**Applied lesson**:
A lesson that changed what an agent did, recorded as `Lesson <id8> applied: <evidence>` in an **Issue**'s Built section or a fix commit's body. `seed.mjs lessons` counts them.
_Avoid_: Read lesson — reading a lesson is being shown it; only an applied one changed the work.

**Wrong lesson**:
A **Shown lesson** whose content an agent found false for work it fits: its step fails, or its claim no longer holds. Recorded as `Lesson <id8> wrong: <why>` where applied lines go. The **Lesson sweep** sharpens it with a supersede or retracts it with a tombstone. A Shown lesson that does not fit the work, a misfire, gets no line; the sweep narrows its `paths` when it reached a file it is not about.
_Avoid_: Harmful lesson, bad lesson — "wrong" names the verdict line itself.

**Lesson catalog**:
One line per live lesson — type, short id, and the opening of its When — handed to the agent before its first prompt. It tells the agent what the memory log holds; `seed.mjs lesson <id8>` prints one lesson in full.
_Avoid_: Digest, index — the digest printed every lesson in full at claim; the catalog replaces it and never carries a lesson's body.

**Path trigger**:
The `paths` globs on a lesson. When the agent reads, edits, or writes a matching file, the lesson arrives in full, whatever **Issue** is claimed.
_Avoid_: Scope, glob rule — a lesson's feature is its provenance, and only its Path trigger decides when it arrives.

**Shown lesson**:
A lesson delivered to a session in full, by its **Path trigger** or by `seed.mjs lesson <id8>`. Close records a ticket's Shown lessons in the commit's `Lessons-shown:` trailer, so `seed.mjs lessons` can set shown against applied and wrong.
_Avoid_: Surfaced lesson, fired lesson, read lesson — "shown" is what the trailer and the count say.

**Stale lesson**:
A lesson whose **Path trigger** matches no tracked file: the files it warns about are gone. A tombstone candidate, never retracted automatically.
_Avoid_: Expired lesson — nothing expires by date; staleness is evidence from the tree.

**Promoted lesson**:
A lesson whose rule now lives in a guard plus a line of always-loaded text, retired by a tombstone whose reason names the guard. A **Missed lesson** that keeps missing after sharpening is the candidate.
_Avoid_: Enforced lesson, hardened lesson — the lesson itself is gone; the guard and the text carry its rule.

**Candidate**:
A live lesson as `seed.mjs lessons --candidates` lists it for an improvement cycle: its short id, scope, `paths`, and counts, ranked by how often it was found wrong, then applied. A rank only orders the examination; whether a candidate indicates a shortcoming is judged afterwards.
_Avoid_: Promotion candidate — most candidates stay lessons.

**Declined record**:
One line in the main checkout's `.seed/.local/improve-declined.jsonl`: a **Candidate** an improvement cycle examined and turned down, with its counts at that moment, the reason, and the date. A later run skips the candidate until its counts grow. Machine-local and never pruned.
_Avoid_: Rejection log — a skeptic's reject is one reason among several.

**Trackback**:
A traceable event during **Batch** work where effort went astray: a step that failed and needed a manual workaround, a wrong first attempt, a blocking review finding, or a stop or halt. Written down as a fact, never judged on the spot — in the **Issue**'s `## Trackbacks` section, or in a fix commit's `Trackbacks:` line.
_Avoid_: Cost event, setback, memory event, surprise — "cost" reads as token cost, "memory event" promises a memory-log write that most Trackbacks never make, and "surprise" has no boundary.

**Lesson sweep**:
The end-of-**Batch** step that gives every **Trackback** a verdict in the end report's `Lessons` section: recorded, naming its route; not recorded, naming why; or a **Missed lesson**, sharpened.
_Avoid_: Retro, retrospective — a Lesson sweep judges recorded Trackbacks only, not the Batch as a whole.

## Relationships (memory)

- A **Write-seam nudge** points at exactly one write path (`/remember`); no seam appends to the memory log directly.
- A **Stop-point nudge** asks a narrower question than a **Close-out nudge**, because a stop has already established that the work was costly.
- Every lesson in the memory log names exactly one feature, or is a **Repo-global lesson**; there is no third, untagged state on write.
- A **Lesson sweep** judges each **Trackback** of its **Batch** exactly once; outside a **Batch**, a **Write-seam nudge** is still the only judgment point.
- Every live lesson has one line in the **Lesson catalog**; a lesson reaches an agent in full only as a **Shown lesson**.
- A lesson has at most one **Path trigger**; a supersede without `paths` keeps the trigger of the lesson it corrects.
- A **Shown lesson** may end as an **Applied lesson**, a **Wrong lesson**, or neither; only a **Wrong lesson** obliges the **Lesson sweep** to act.

**Ownership class**:
The per-path policy — `harness`, `config`, `merge`, or `package` — that decides what `apply` may do to a shipped file. `harness` is seedling-owned and written unconditionally; `config` is consumer-owned and written once; `merge` is shared and three-way merged; `package` is `package.json`'s dedicated key-merge. Assigned in `scripts/lib/dist-manifest.mjs`'s `classes` and enforced by `manifest-coverage.test.mjs`: every shipped path must resolve to exactly one.
_Avoid_: Copy policy, tier — `copy`/`stub`/`merge`/`exclude`/`directories` are shipping tiers (how a path's bytes reach `dist/`), a separate axis from the class (what apply may then do with them); the two used to be conflated under a single copy-or-skip rule this term replaces.

**Collision**:
A `harness`-class path present in a consumer's tree that `apply` has never recorded — apply cannot tell it from the consumer's own file of the same name, so it never writes it, and reports the path for the consumer to resolve.
_Avoid_: Locally edited — the classifier's only outcome for this case before ownership classes existed; a harness path with no marker entry was never edited by the consumer at all, so folding it into the same label hid a namespace clash behind a term meant for real drift. A `merge`-class path's genuine edit that can't be resolved automatically is a **Conflict**, not "locally edited".

**Base**:
The stored copy of the content `apply` last wrote for a path — the base blob under `.seedling/base/`, keyed by the marker hash recorded for that path — the third input to a three-way merge alongside the consumer's local edit and seedling's incoming content.

**Kept**:
The outcome for a `config`-class path already present in the target: apply leaves it untouched regardless of content, and never writes it. Silent on a default run; named only under `--dry-run`/`--interactive`, since the whole point of the class is to stop reporting a file the consumer owns as drift.

**Default-changed**:
The report line for a `kept` path whose marker hash (recorded when the consumer's copy was created) no longer matches seedling's current shipped content for that path — the default the consumer started from has since moved. Repeats on every apply until the marker entry moves, which only `--force` or `--interactive` does; an ordinary apply never updates a `config`-class marker entry. A path with no marker entry at all (a legacy config file that predates the marker) is `kept` with no `default-changed` line, since there's no recorded hash to compare against.

**Conflict**:
The outcome for a `merge`-class path whose local edit can't be resolved against the incoming content automatically — a three-way merge found overlapping edits, no base was ever recorded for the path, its content is binary, or the merge engine itself couldn't be spawned. The attempted merge's output (conflict markers, a two-way diff, or a message naming why neither was possible) is written to a mirrored path under the gitignored `.seedling/conflicts/` side directory; the real file is never touched. That directory is emptied at the start of every apply, so a stale conflict from an earlier release never masquerades as a current one. A Conflict is closed by hand-merging the incoming change into the real file and answering `resolved` under `--interactive`. That records the incoming content as the path's base, so the next release merges only what changed upstream since. Until then, every apply diffs against the older base and reports the same Conflict again.
_Avoid_: Skipped, locally edited — names for discarding the merge attempt's output instead of writing it out somewhere the consumer can resolve it.

**Harness doc**:
A seedling-owned reference document shipped into a consumer at `.claude/skills/seed/docs/<name>.md` — `harness`-class, overwritten on every apply, never pointing at any consumer file. The whole of what seedling used to ship under `docs/` (`docs/agents/*.md`, `docs/WORKFLOW.md`, `docs/explainers/README.md`) is a Harness doc; `docs/` itself is the consumer's, and seedling writes nothing there beyond `.gitkeep` stubs.
_Avoid_: Agent doc, template doc — neither says who owns it, which is the only thing the term exists to say.

**Project doc**:
The consumer's own additions to a Harness doc's topic, at the mirrored path `docs/agents/<name>.md` — same filename, consumer-owned, never shipped, optional. `.claude/rules/seedling.md` names the pairing once, generically; a Harness doc never names its Project doc.
_Avoid_: Local doc, override — a Project doc extends, it does not replace; the Harness doc still applies in full.

**Ownership header**:
The fixed first-line comment every shipped code file carries, stating its own **Ownership class** in the consumer's terms — "Yours", "Seedling's, overwritten on apply", "Shared, merged" — and, for a `harness` file, where a project change belongs instead. The class is decided in the manifest, which a consumer never opens; the header is where the decision reaches the reader. Docs need none: a **Harness doc**'s path is its header.

**Removed**:
The outcome for a marker-recorded `harness`-class path that seedling no longer ships and whose content still matches its marker hash: apply deletes it. The mirror of `harness` being written unconditionally — the only bytes apply ever deletes are bytes it provably wrote itself.

**Orphaned**:
The outcome for a marker-recorded `harness`-class path that seedling no longer ships and whose content differs from its marker hash: apply never deletes it, and the report line names where the consumer's edits belong (the mirrored **Project doc**, or the config-class seam). A `config`/`merge`-class path leaving the manifest is neither — it is the consumer's and apply says nothing.
_Avoid_: Stale, leftover — both suggest the file is junk; an orphaned file holds a consumer edit that has not been moved yet.

## Relationships (ownership)

- Every **Harness doc** has at most one **Project doc**, found by filename mirror alone; the rules file routes to both and the Harness doc knows nothing of it.

- A **Collision** can only occur for a `harness`-class path; a marker-less `config`-class path present in the target is `kept` instead, since a config path is the consumer's outright and can never be mistaken for someone else's file the way a `harness` path can; a marker-less `merge`-class path is a **Conflict** too, carrying a two-way diff since it has no **Base** to merge against.
- A **Base** is read only for a `merge`-class path's three-way merge; `harness` and `config`-class paths are written or kept outright and never consult one.
- A **Kept** path and a **Default-changed** line for that same path are not mutually exclusive — the file stays kept either way, and default-changed is an additional note on top, not a different outcome.
- A **Conflict** exists only for a `merge`-class path; the same "apply can't tell what to do" situation is a **Collision** for a `harness`-class path and never arises at all for a `config`-class path, which is always **Kept**.

## Language (workflow)

**Batch**:
The **Issues** one worktree's branch carries to one PR, worked in one session by default and split across sessions only when context runs long. A single Issue worked alone is a batch of one.
_Avoid_: Run, sprint — "run" invites reviewing once per session, which double-reviews a Batch split across two sessions.

**Spike**:
An idea built unattended on its own branch, with its **Spec** and **Issues** on that branch only, kept as a PR or deleted whole once the user has judged the result.
_Avoid_: Prototype — a prototype answers one design question with throwaway code outside the real structure; a Spike builds the real thing in the real code.

**Built section**:
The `## Built` section of an **Issue**, written at close: the files, entry points, and seams the Issue created, each new file with the convention it follows. It stays as it was at close. An Issue's ledger entry is its Built section plus the later commits carrying its `Ticket:` trailer, whose bodies state what they changed in the same terms; a **Batch**'s ledger entries, in the order its Issues closed, are its ledger.
_Avoid_: Progress log, ledger file — there is no separate file; the ledger is these sections and those commits.

**Finding**:
One problem a review axis reports, carrying a severity — blocking or advisory — and exactly one verdict: fix, leave, ask, or issue.
_Avoid_: Triage — that word belongs to `/seed triage` and its Issue statuses.

## Relationships (workflow)

- A **Batch** gets exactly one review, before its PR, however many sessions it took.
- Every **Finding** gets exactly one verdict, as every **Trackback** gets one in the **Lesson sweep**.
- Every closed **Issue** in a **Batch** carries a **Built section**; a **Closure note** stays rare and separate.
- A **Spike** is a **Batch** whose **Spec** and **Issues** never reach the default branch unless it is kept.

## Language (v5 distribution)

Decided in ADR 0010 and ADR 0011 for v5; the ownership terms above describe v4's `apply` until v5 ships.

**Seed bundle**:
The directory holding the `/seed` Skill's router, Seed command references, Harness docs, and code, owned by seedling and replaced wholesale on every **Sync**. Its source lives at `.claude/skills/seed/`; each **Host** receives a copy at its own skill path.
_Avoid_: Plugin, package, dist — each names a delivery mechanism v5 does not use.

**Seed command**:
One subcommand of the **Seed bundle**, invoked as `/seed <command>` and defined by one reference file inside it.
_Avoid_: Skill — in v5 the bundle is the one shipped Skill, and its commands are not Skills of their own.

**Shared file**:
A path that both seedling and the consumer would write. Seedling writes none, except the **Frozen hook block**.
_Avoid_: Merge file — merging is what v5 stops doing.

**Host**:
An agent harness that runs the Seedling workflow, such as Claude Code, GitHub Copilot, or pi.
_Avoid_: Provider, model — those name the services and models a Host uses, not the harness.

**Host shim**:
The adapter between a **Host**'s events and the **Seed bundle**'s hook dispatcher. Pi uses a Host shim; Claude Code and Copilot use the **Frozen hook block**.
_Avoid_: Plugin — a Host shim names the adapter's role, not its distribution channel.

**Frozen hook block**:
Seedling's entries in `.claude/settings.json`, one per hook event, each dispatching into the **Seed bundle**, with content that stays the same across releases.

**Sync**:
The command that installs or updates seedling in a project, pinned by the release tag it is given.
_Avoid_: Apply, install, update — `apply` is v4's merge-based predecessor, and one verb covers both a first install and an update.

**Consumer config**:
`.seed/config.json` — the consumer's settings for seedling, such as its own quality-gate steps, held as data rather than code.
_Avoid_: Gate steps file — the file holds more than gate steps, and `quality-gate-steps.mjs` is the v4 code it replaces.

## Relationships (v5 distribution)

- A **Seed bundle** holds exactly one reference per **Seed command**.
- **Sync** writes each selected **Host**'s **Seed bundle** and generated rules, plus its **Host shim** or the **Frozen hook block**. It creates missing consumer paths, **Consumer config** included, once and never writes them again.
- A **Host shim** and the **Frozen hook block** connect different **Hosts** to the same hook dispatcher; neither defines a second implementation of its checks.
- The **Frozen hook block** is the only **Shared file** seedling writes.
- **Removed** and **Orphaned** outlive `apply`: v5's one-off `migrate` command uses them to retire a v4 consumer's harness files.
