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
A live lesson as `seed.mjs lessons --candidates` lists it: its short id, scope, `paths`, counts, and supersede history, ranked by its misses (wrong lines and sharpenings), then applied. A rank only orders the examination; whether a candidate indicates a shortcoming is judged afterwards.
_Avoid_: Promotion candidate — most candidates stay lessons.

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

**Harness doc**:
A seedling-owned reference document shipped into a consumer at `.claude/skills/seed/docs/<name>.md`, replaced on every **Sync**, never pointing at any consumer file. `docs/` itself is the consumer's.
_Avoid_: Agent doc, template doc — neither says who owns it, which is the only thing the term exists to say.

**Project doc**:
The consumer's own additions to a Harness doc's topic, at the mirrored path `docs/agents/<name>.md` — same filename, consumer-owned, never shipped, optional. `.claude/rules/seedling.md` names the pairing once, generically; a Harness doc never names its Project doc.
_Avoid_: Local doc, override — a Project doc extends, it does not replace; the Harness doc still applies in full.

## Relationships (ownership)

- Every **Harness doc** has at most one **Project doc**, found by filename mirror alone; the rules file routes to both and the Harness doc knows nothing of it.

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

**Feature review**:
The Architecture axis's range over an **Effort**'s whole history: from the parent of its first `Ticket:` commit, scoped to the paths its `Ticket:` commits touched. Inside a **Batch** review it replaces the merge-base for that axis alone; on its own it runs as `/seed review feature <slug>`.
_Avoid_: Final review, second review — it runs inside every Batch review of an Effort, not as a pass of its own at the end.

## Relationships (workflow)

- A **Batch** gets exactly one review, before its PR, however many sessions it took.
- In a **Batch** review of an **Effort**, the Architecture axis is a **Feature review**; for an **Area** it keeps the merge-base.
- Every **Finding** gets exactly one verdict, as every **Trackback** gets one in the **Lesson sweep**.
- Every closed **Issue** in a **Batch** carries a **Built section**; a **Closure note** stays rare and separate.
- A **Spike** is a **Batch** whose **Spec** and **Issues** never reach the default branch unless it is kept.

## Language (v5 distribution)

Decided in ADR 0010 and ADR 0011.

**Seed bundle**:
The directory holding the `/seed` Skill's router, Seed command references, Harness docs, and code, owned by seedling and replaced wholesale on every **Sync**. Its source lives at `.claude/skills/seed/`; each **Host** receives a copy at its own skill path.
_Avoid_: Plugin, package, dist — each names a delivery mechanism v5 does not use.

**Seed command**:
One subcommand of the **Seed bundle**, invoked as `/seed <command>` and defined by one reference file inside it.
_Avoid_: Skill — in v5 the bundle is the one shipped Skill, and its commands are not Skills of their own.

**Shared file**:
A path that both seedling and the consumer would write. Seedling writes none, except the **Frozen hook block** in `.claude/settings.json` and the `seedling` entry in `.agents/hooks.json`.
_Avoid_: Merge file — merging is what v5 stops doing.

**Host**:
An agent harness that runs the Seedling workflow, such as Claude Code, GitHub Copilot, pi, or Google Antigravity.
_Avoid_: Provider, model — those name the services and models a Host uses, not the harness.

**Host shim**:
The adapter between a **Host**'s events and the **Seed bundle**'s hook dispatcher. Pi and Google Antigravity use a Host shim; Claude Code and Copilot use the **Frozen hook block**.
_Avoid_: Plugin — a Host shim names the adapter's role, not its distribution channel.

**Frozen hook block**:
Seedling's entries in `.claude/settings.json`, one per hook event, each dispatching into the **Seed bundle**, with content that stays the same across releases.

**Sync**:
The command that installs or updates seedling in a project, pinned by the release tag it is given.
_Avoid_: Apply, install, update — one verb covers both a first install and an update.

**Consumer config**:
`.seed/config.json` — the consumer's settings for seedling, such as its own quality-gate steps, held as data rather than code.
_Avoid_: Gate steps file — the file holds more than gate steps.

## Relationships (v5 distribution)

- A **Seed bundle** holds exactly one reference per **Seed command**.
- **Sync** writes each selected **Host**'s **Seed bundle** and generated rules, plus its **Host shim** or the **Frozen hook block**. It creates missing consumer paths, **Consumer config** included, once and never writes them again.
- A **Host shim** and the **Frozen hook block** connect different **Hosts** to the same hook dispatcher; neither defines a second implementation of its checks.
- The **Frozen hook block** (`.claude/settings.json`) and the `seedling` entry in `.agents/hooks.json` are the only **Shared files** seedling writes.
