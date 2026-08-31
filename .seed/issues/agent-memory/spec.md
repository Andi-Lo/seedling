---
State: area
---

## Problem Statement

A fresh Claude Code session in this repo starts from zero. Every mistake,
dead-end, and non-obvious repo gotcha a past session paid for is gone the
moment that session's context clears — the next agent re-discovers the same
trap, re-walks the same abandoned approach, or re-learns the same undocumented
constraint. This repo's existing durable surfaces (`CONTEXT.md`'s domain
language, `docs/adr/`'s hard decisions, closure notes and `Ticket:` trailers)
deliberately hold only the durable, one-off record of _why code exists_ — none
of them is meant to, or should, carry the ephemeral, granular "here's a trap I
hit and how I got out of it" kind of learning that accumulates across sessions
working the same repo. There is nowhere for that kind of lesson to live, so it
doesn't survive.

## Solution

A per-project, opt-in (default **off**) repo-agent memory feature: an
append-only JSONL event log under `.seed/memory/`, written through one skill
(`/remember`) and read automatically at the start of each ticket
(`seed:start`), filtered to the feature currently being worked. A four-state
lifecycle (`inactive` → `active`/`paused`/`local`) lets a maintainer choose
whether the log is shared and committed, frozen, local-only, or off entirely.
A layered guardrail blocks credential-shaped secrets before they're written.
The feature wires into the existing pipeline through the seams that already
exist — `seed:start`'s claim output, `/implement`'s and `/fix`'s close-out
steps, the `Stop` gate's validator chain — rather than adding new automation
surfaces, and it explicitly does not duplicate what `CONTEXT.md`, ADRs, or
closure notes already hold.

## User Stories

1. As an agent starting a ticket, I want to see prior lessons relevant to this
   ticket's feature the moment I claim it, so that I don't repeat a mistake a
   previous session already paid for.
2. As an agent, I want that prior-lessons digest to be filtered to my
   ticket's feature, not the whole repo's history, so that I'm not skimming
   irrelevant entries from unrelated work.
3. As an agent, I want the digest to reflect only the current, corrected form
   of a lesson — not a superseded or retracted one — so that I don't act on
   advice a later session already proved wrong.
4. As an agent finishing a ticket, I want to be prompted to weigh whether the
   work left a lesson worth keeping, so that recording isn't purely something
   I have to remember to initiate myself.
5. As an agent running `/fix`, I want the same prompt at the point I'm about
   to commit a root-cause fix, so that a dead-end or gotcha found while
   debugging isn't lost just because it happened outside a ticket's
   close-out.
6. As an agent, I want a clear, narrow test for whether something is worth
   recording (costly, non-derivable, actionable, recurring), so that the log
   doesn't fill up with low-signal restatements of things any agent could
   re-derive by reading the code.
7. As an agent weighing whether to record something, I want to be pointed at
   `CONTEXT.md` or an ADR instead when the finding is actually a durable,
   repo-wide fact or a hard decision, so that memory doesn't become a second,
   competing home for information that already has one.
8. As an agent writing an entry, I want a small, closed set of entry types
   (mistake, dead-end, gotcha, recipe) to choose from, so that I can classify
   a lesson quickly and reliably instead of agonizing over a large taxonomy.
9. As an agent, I want every entry to carry a stable id, a timestamp, and the
   feature it came from, so that later corrections and read-time filtering
   both have something reliable to key off.
10. As an agent who discovers an earlier lesson was wrong or has been fixed, I
    want to append a correction (`supersede`) or retraction (`tombstone`)
    rather than edit the original line, so that the log stays append-only and
    the history of what was believed when is never lost.
11. As a maintainer, I want the log to never contain a plain-text credential,
    API key, or token, so that committing and pushing this log carries no
    secret-leak risk beyond what the rest of the repo already carries.
12. As an agent about to write an entry, I want an automatic scan for
    fixed-shape secrets (provider-prefixed tokens, PEM blocks, JWTs,
    high-entropy strings) to block the write before it touches disk, so that
    the earliest, cheapest gate catches the common case.
13. As a maintainer, I want the same scan to run again on an independent,
    deterministic rail before a turn can end, so that a secret that bypassed
    the skill (a manual edit, another tool) is still caught locally.
14. As an agent, I want a narrow escape hatch (an inline allow-pragma or a
    small allowlist) for a false-positive secret-shaped match, so that the
    guardrail doesn't make the log unusable over legitimate content that
    merely looks secret-shaped.
15. As a maintainer, I want it stated plainly that the guardrail catches
    credential-shaped content, not business-internal sensitivity (customer
    names, roadmap, contract terms), so that I don't mistake automated
    scanning for a review I still need to do myself at commit time.
16. As a maintainer who discovers a leaked secret already committed, I want a
    documented runbook that rotates the credential first, deletes the log
    line second, and records a secret-free incident entry third, so that the
    response is the same every time and rotation — the actual fix — never
    gets skipped in favor of just deleting the line.
17. As a maintainer running that runbook, I want to be told to sync
    immediately before deleting the line and push immediately after, plus
    verify by grepping the merged result for the deleted entry's id, so that
    a concurrent branch's nearby append can't cause `git`'s `union` merge
    driver to silently readmit the line I just deleted.
18. As a maintainer, I want the log to be a single append-only path
    (`/remember`), invoked either ad hoc by an agent's own judgment or nudged
    at a pipeline seam, so that there is exactly one guardrail chokepoint to
    reason about rather than several write paths each needing its own.
19. As a maintainer, I want no unattended auto-append at any pipeline seam, so
    that the log can't silently fill with low-signal episode dumps from every
    ticket close regardless of whether anything worth keeping actually
    happened.
20. As a maintainer, I want the memory feature off by default in any project
    that adopts this tooling, so that no repo has memory forced on it just by
    picking up the template.
21. As a maintainer, I want to explicitly opt a project into memory being
    shared and committed (`active`), frozen-but-readable (`paused`), or
    local-only and gitignored (`local`), so that I control the feature's
    blast radius and visibility per project.
22. As a maintainer, I want the chosen state itself to always be visible in
    the repo — even in `local` mode — so that any clone or collaborator can
    tell at a glance that this feature is active locally for someone, without
    that person's actual log content ever being exposed.
23. As a maintainer, I want a single toggle command to move between states,
    so that switching modes doesn't require me to hand-edit `.gitignore`,
    `.gitattributes`, and a state file separately and correctly every time.
24. As a maintainer, I want downgrading out of `active` or `inactive` to never
    silently delete history I might still want, so that experimenting with
    the feature's lifecycle carries no risk of losing content by accident.
25. As a maintainer, I want promoting a `local` log's content into `active`
    (committed and pushed) to require an explicit, deliberate step, so that
    content written under the assumption "this never leaves my machine"
    doesn't get shared just because I flipped a toggle without thinking about
    it.
26. As a maintainer, I want the log stored in a location and merge
    configuration that never produces a git conflict when two branches both
    append, so that two agents working in parallel worktrees never have to
    manually reconcile memory-log conflict markers.
27. As a maintainer, I want that merge configuration to be git's own built-in
    mechanism rather than a custom driver binary, so that a fresh clone gets
    working conflict-free merges with no extra setup step.
28. As an agent reading the log, I want to be able to trust that ordering and
    duplicate-detection are handled at read time (sorted by timestamp,
    deduplicated by id), not assumed from file order, so that a `union`-merged
    file's known-random line order never produces a wrong or duplicated
    reading of the log.
29. As a maintainer, I want the validator that checks each log line's shape
    and scans for secrets to run on the exact same rail (the `Stop` gate) that
    already enforces lint, ticket-frontmatter validity, and the test suite, so
    that memory-log correctness is enforced the same way everything else in
    this repo already is, not by a bespoke mechanism.
30. As a maintainer whose project has no CI configured, I want the memory
    feature to work correctly using only the local `Stop` gate, so that
    adopting memory doesn't implicitly require setting up CI first.
31. As a maintainer, I want no separate `/memory` umbrella skill and no
    standalone query/search skill in the first version, so that the surface
    area a person has to learn is exactly the small set of verbs the feature
    actually needs (write, read-automatically, toggle-state), not a mega-skill
    or speculative tooling nobody asked for yet.
32. As an agent, I want the digest to warn me when it's grown large enough
    that a consolidation pass is due, so that log bloat is visible before it
    becomes a problem rather than discovered by accident.
33. As a maintainer, I want the write path, the read path, and the state
    toggle each covered by unit tests on their pure decision logic, in the
    same style already used elsewhere in this repo's `.seed/scripts/lib/`, so
    that a future change to any of them can be verified without hand-testing
    a live session every time.

## Implementation Decisions

**Storage & merge** (`.seed/issues/agent-memory/issues/04-*.md`)

- Single file: `.seed/memory/log.jsonl`. No pre-partitioning by feature or
  date in this version.
- `.gitattributes` gains a glob-scoped entry, `.seed/memory/*.jsonl
merge=union`, matching the style of the existing `.seed/issues/INDEX.md
merge=union` line — scoped to the directory, not one filename, so a future
  rotated archive segment inherits the same merge strategy automatically.
- `union` is git's own built-in merge driver (no custom driver registration);
  it resolves a genuinely conflicting hunk by keeping lines from **both**
  sides, which is why result order is not reliable — the read path (below)
  never trusts file order.

**Activation state** (`.seed/issues/agent-memory/issues/09-*.md`)

- A committed marker, `.seed/memory/state.json`, `{"state":
"<inactive|active|paused|local>"}`. Always committed regardless of the
  value it holds — the marker records intent; the log payload follows the
  state it names.
- A toggle script/CLI, `seed-memory-state.mjs` (`npm run seed:memory-state --
<state>`), following the existing `seed-<verb>.mjs` / `seed:<verb>` naming
  already used by `seed-start.mjs`/`seed-close.mjs`.
- Transition behavior: `active → paused` and back leave the log file
  untouched (still committed, appends just stop being accepted). `active →
local` untracks the file (`git rm --cached`) without deleting its bytes and
  adds the ignore entry. `active`/`paused` → `inactive` leaves the log
  committed and frozen — no deletion, no archiving. `local → active` is
  guarded: refused by default unless an explicit override is passed, since it
  changes the sharing assumption content was written under.

**Schema & taxonomy** (`.seed/issues/agent-memory/issues/05-*.md`)

- One JSONL record per line. Closed 6-value `type` enum: four lesson types
  (`mistake`, `dead-end`, `gotcha`, `recipe`) and two control types
  (`supersede`, `tombstone`) that reference a prior lesson's `id` rather than
  editing it.
- Required on every record: `id` (`crypto.randomUUID()`), `ts` (ISO-8601
  UTC), `type`, `content` (single free-text field; absent only for
  `tombstone`).
- Required on lesson records: `feature` (the primary retrieval key). The
  reserved value `"*"` marks a repo-global lesson — one that surfaces in
  every digest rather than one feature's (ticket 19).
- Optional on lesson records: `tags` (free-form, lowercase-kebab convention,
  not enforced), `session`.
- Control records additionally carry `supersedes` (the target `id`);
  `tombstone` may carry `reason`.
- No `expiry` field — obsolescence is handled by an explicit `tombstone` plus
  read-time recency ranking on `ts`, never a guessed-at-write-time date.

**Guardrail & validation** (`.seed/issues/agent-memory/issues/01-*.md`,
`05-*.md`)

- Defense in depth: a pre-write scan inside `/remember` (early stop) plus an
  independent, deterministic `seed-validate-memory.mjs` on the `Stop` gate
  (authoritative local rail, scans only newly appended lines). No CI leg in
  this version — this repo has no CI pipeline; documented as a future
  addition once one exists.
- Detection scoped to credential-shaped content only: fixed-shape provider
  tokens, PEM blocks, JWTs, and narrowed Shannon-entropy strings. Explicitly
  **not** scoped to business-internal sensitivity — that stays human
  judgment at commit-time review, not tooling.
- Action on a hit: block the write. Redaction offered only as an
  author-assist suggestion, never silent. Escape hatch: an inline
  allow-pragma plus a small allowlist file for confirmed false positives.
- `seed-validate-memory.mjs` validates **per line**, independent of whole-file
  structure (so it's immune to `union`-scrambled ordering), and no-ops
  entirely when the log is absent (`inactive` state).

**Write path** (`.seed/issues/agent-memory/issues/06-*.md`)

- One write path: the `/remember` skill. Invoked ad hoc by agent judgment, or
  nudged at a pipeline seam (below) — never unattended auto-append.
- Append order: resolve state (suppress if `paused`/`inactive`) → guardrail
  scan (runs even in `local`, since an on-disk leak is still a leak) →
  schema-shape check → append.

**Leak remediation** (`.seed/issues/agent-memory/issues/01-*.md`, `06-*.md`,
`04-*.md`)

- A documented break-glass runbook, not automated tooling: (1) rotate the
  credential immediately, (2) sync to latest, delete the offending line, push
  immediately, (3) grep the merged/pushed log for the deleted entry's `id` to
  confirm `union` didn't readmit it via an overlapping hunk, (4) record a
  secret-free incident entry. A full history rewrite (`git filter-repo`/BFG)
  is called out as a separate ops runbook item, not something this feature
  automates.

**Read path & digest** (`.seed/issues/agent-memory/issues/07-*.md`,
`08-*.md`)

- A digest is computed **on read**, at `seed:start`, immediately after its
  existing pipeline-position line — no read happens outside this seam in this
  version (no standalone query skill).
- Digest inputs: the log filtered to the claimed ticket's `feature` plus
  every repo-global (`"*"`) lesson, with live `supersede`/`tombstone` control
  records applied and duplicates collapsed by `id`, sorted newest-first by
  `ts`. Printed nothing when state is `inactive`.
- When the digest's size crosses a rough size anchor (the ~200-line/~25KB
  range this repo's own `consolidate-memory` skill already uses for a
  different memory surface, borrowed here as a sane trigger point, not a
  hard requirement), the digest itself prints a one-line hint to run
  `seed:memory-consolidate`.
- Log rotation/checkpointing and promotion of recurring lessons into
  `CONTEXT.md`/ADRs are explicitly **not** built in this version (see Out of
  Scope).

**Pipeline integration** (`.seed/issues/agent-memory/issues/08-*.md`)

- No umbrella `/memory` skill. Four focused surfaces: `/remember` (write),
  the automatic digest at `seed:start` (read), `seed:memory-state` (toggle,
  this spec), and `seed:memory-consolidate` (condense — named here, designed
  by a future ticket, not built now).
- The write-side nudge is a **skill-instruction** addition, not a hook (it's
  a judgment call, not a mechanical check): one sentence added to
  `skills/implement/SKILL.md`'s close-out step (before `seed:close`) and one
  to `skills/fix/SKILL.md`'s step 6 (before its commit), each pointing at the
  #03 capture-worthiness test and at `CONTEXT.md`/ADR as the routing
  alternative when the finding isn't memory's job. `/orchestrate` needs no
  separate wiring — it drives every ticket through `/implement` and every
  finding through `/fix`.
- `seed-validate-memory.mjs` joins `GATE_STEPS` in
  `.claude/hooks/lib/quality-gate-steps.mjs`, alongside the existing
  `issue frontmatter` step.

**Testing seam** (agreed in conversation, ahead of `/to-tickets`)

- Three pure, unit-tested modules under `.seed/scripts/lib/`, one per
  concern, mirroring this repo's existing `seed-tracker.mjs`/`seed-git.mjs`/
  `seed-session.mjs` split rather than one combined module:
  - schema-and-secret-guardrail validation (given a line or a whole log,
    return valid/invalid plus reason),
  - state-transition planning (given current/target state, return what to
    write/untrack per the table above),
  - digest building (given log lines and a `feature` filter, apply
    `supersede`/`tombstone`, sort and dedup, return the digest).
- The CLI-facing wrappers (`seed-validate-memory.mjs`, `seed-memory-state.mjs`,
  the `/remember` write script, `seed-start.mjs`'s digest call) stay thin I/O
  shims around those modules and are verified manually in a live session, the
  same way `docs/agents/quality-gate-hooks.md`'s hook-wiring section already
  documents — not unit-tested directly.

## Testing Decisions

- A good test here verifies external behavior — given a log/state input,
  what decision or output comes out — not implementation details like which
  regex matched or how a file was read.
- Each of the three pure modules above gets `node:test`/`assert/strict`
  coverage in its own file, matching the one-file-per-concern style of
  `seed-tracker.test.mjs`/`seed-session.test.mjs`: the guardrail module's
  tests cover known-secret-shaped inputs (block), clean content (pass), and
  the allowlist escape hatch; the state module's tests cover every
  transition in the table above, including the guarded `local → active`
  refusal; the digest module's tests cover `supersede`/`tombstone`
  application, `id`-based dedup, `feature` filtering, and that a
  deliberately scrambled input line order still produces the correct sorted
  digest (the direct test for the `union`-random-order risk `04` identifies).
- `seed-validate-memory.mjs`'s addition to `GATE_STEPS` follows the existing
  pattern other steps there already use — no new test infrastructure, just a
  new entry exercised the same way `issue frontmatter` already is.
- The CLI wrappers and skill-instruction nudges are manually verified in a
  live session (a real `/remember` invocation, a real `seed:start` on a
  ticket with existing memory content, a real close-out prompting the nudge)
  rather than automated — this repo has no harness for hook/skill wiring
  itself, matching how `docs/agents/quality-gate-hooks.md` already documents
  manual verification for the rest of `.claude/hooks/`.
- Prior art for this split: `.seed/scripts/lib/seed-tracker.mjs` +
  `seed-tracker.test.mjs`; `.claude/hooks/lib/quality-gate-runner.mjs` +
  its test file.

## Out of Scope

- **Log rotation / checkpointing** (condensation level 2) — deferred to a
  future ticket, not yet filed, once the log has real content making the
  design concrete rather than speculative.
- **Promotion of recurring lessons into `CONTEXT.md`/ADRs** (condensation
  level 3) — same deferral; the map's own notes already marked this
  second-order.
- **A standalone query/search skill or command** beyond the automatic,
  feature-filtered digest at `seed:start` — nothing rules it out later, but
  it isn't built now.
- **CI-based secret scanning or a scheduled condense job** — this repo has
  no CI pipeline; both stay a documented future addition once one exists,
  not a gap this spec is expected to close.
- **Automated judgment of business-internal sensitivity** (customer names,
  roadmap, internal URLs) — explicitly out of scope for tooling; stays human
  review at commit time, as the guardrail research concluded no scanner can
  classify meaning-based sensitivity.
- **`git filter-repo`/BFG history rewriting** for leak remediation — named as
  an ops runbook item in the leak-deletion procedure, not something this
  feature automates or ships tooling for.
- **Retroactively populating the log** with lessons from before this feature
  existed — the log starts empty at adoption; nothing back-fills historical
  sessions' findings.
- **Analysis-over-findings → auto-generated automations/scripts** (mining
  the log for recurring problems to generate new tooling) — the map's own
  "Out of scope" note; a future effort once the log has accumulated real
  content.

## Further Notes

- This spec synthesizes nine resolved wayfinder tickets
  (`.seed/issues/agent-memory/issues/01-09-*.md`) and their cited research
  (`.seed/issues/agent-memory/research/*.md`); consult a specific ticket for
  the full reasoning behind any decision summarized above.
- The read-path design deliberately mirrors the closest prior-art match
  found during research — the Claude memory tool's "cheap index, read only
  what's relevant" pattern (`research/02-memory-mechanics.md`) — made sharper
  here because the schema's `feature` field turns "what's relevant" into an
  exact lookup rather than a model guessing from filenames.
- The activation-state design mirrors two precedents already in this exact
  repo (`.claude/settings.json`/`settings.local.json`,
  `.seed/.sessions.json`): split committed-intent from machine-local-payload
  by whole file, never by field within one file.
- The feature ships **inactive by default** — nothing in this spec turns
  memory on for any project automatically; adoption is an explicit
  `seed:memory-state -- active` (or `local`) by a maintainer.

---

## Extension: write triggers

Everything above describes v1 as shipped. This section extends it rather than replacing it: the
write path, schema, guardrail, state lifecycle, and digest are unchanged, and the v1 sections stay
the accurate record of what was built. What changes is **when** an agent is prompted to write.

Motivated by `issues/20-write-seam-nudges-fire-at-close-out-not-at-the-moment-of-cost.md`, and
dependent on `issues/19-feature-less-memory-entries-are-write-reachable-but-read-unreachable.md`
— this work is blocked by 19, per "Sequencing" below.

### Problem

The loop reads reliably and writes by luck. `seed:start` pushes a feature-filtered digest at every
claim whether or not anyone asks for it, so the read half is guaranteed. The write half is entirely
voluntary: every line in `.seed/memory/log.jsonl` exists because a model chose to invoke
`/remember`. The guaranteed half is the half that needs content; the optional half is the half that
produces it.

The two nudges placed by ticket 14 fire at the wrong time. One sits in `/implement` (weigh a lesson
just before `seed:close`), one in `/fix` step 6 (weigh a lesson before committing the root-cause
fix). Both fire **after the problem is solved**. The cost of a lesson is felt during the struggle;
once the fix is green the answer reads as obvious, so the agent is asked "was that expensive?" at
exactly the moment it no longer feels expensive. That is hindsight bias, and it is structural —
sharpening the sentence cannot fix a sentence that fires at the wrong time.

Coverage is thin on top of that. Two nudges sit on two paths. A long `/diagnosing-bugs` session, a
`/grill-with-docs` round, or ad-hoc investigation passes no nudge at all; `/remember`'s `description`
field is the only catch-all, and it depends on the model spontaneously self-assessing mid-flow.

Meanwhile the places where a session demonstrably _knows_ it just paid for something record nothing.
`/fix`'s "Guardrails — stop instead of grinding" enumerates four (root cause won't pin to
`file:line`, two fix attempts failed, the fix demands design decisions, the symptom won't reproduce
after two attempts). `/diagnosing-bugs` enumerates more. `/orchestrate` §7 enumerates five
stop-gates. Every one is a _declared, already-detected_ moment where effort was burned, and every
one currently ends by routing work to a ticket or handing control back, without ever asking whether
the trace itself was worth keeping.

### Solution

Move the trigger from "you finished" to "you stopped". The design rule:

> **A memory-write nudge belongs wherever a Skill already tells the agent to stop, abandon, or
> escalate — not only where it tells the agent it is done.**

Detection needs no new machinery, because the Skills have already done it. A stop list is a
declaration that the session has burned effort and knows it; the nudge rides that declaration.

Two things change alongside the placement, because a nudge at a stop answers a different question than
a nudge at a close:

- **The question is narrower.** At a stop, "was this costly?" is already answered — the stop is the
  answer. What is still open is whether the trace transfers: is it non-derivable, and could a future
  agent hit the same wall? The nudge asks those two, not all four.
- **The eligible types are narrower.** A stop produces a `dead-end` or a `gotcha` — "tried A,
  abandoned it because B" is verified even when nothing is fixed. A `recipe` or a corrective
  `mistake` needs a confirmed correction, which a stop by definition does not have, so those stay at
  close-out where the fix is verified. This keeps `/remember`'s "verified beats guessed" rule intact
  rather than trading it away for earlier capture.

The existing close-out nudges stay as shipped, one of them extended rather than rewritten:
`/implement`'s keeps ticket 14's sentence verbatim and gains a recall clause covering anything
flagged at a stop during the ticket. Extending rather than replacing is deliberate — a plain
`/implement` run that never tripped a stop still needs the original question, and a pure recall
prompt would ask such a run to recall something that never happened.

Nothing about the write path itself changes. `/remember` stays the single appender, no nudge writes
unattended, the four-part test still owns the bar, and the feature still ships `inactive`.

### Approach

**Recommended:** Stop-point nudges — extend ticket 14's skill-instruction nudge pattern to the stop
lists the Skill set already enumerates, plus the type/question narrowing above. This version places
exactly one, at `/fix`'s "Guardrails — stop instead of grinding" and its "Where a stop lands"
routing: the site ticket 20 names as the specific untapped moment, and the tightest available test
of whether stop-timing actually beats close-out timing before more attention budget is spent.

**Why:** It fires while the cost is still legible and costs no new mechanism — the detection is text
a Skill already wrote, and skills ship wholesale through the manifest's `directories` tier, so a new
nudge reaches every consumer with no manifest edit and no `.claude/settings.json` change. What it
costs is honesty about its ceiling: it still depends entirely on a model reading and honoring skill
text, and it covers only paths that run a Skill — ad-hoc investigation with no Skill in play still
gets no nudge.

#### Alternatives considered

- **A struggle-detecting hook** (`seed-memory-nudge-hook.mjs`, modeled on `seed-session-hook.mjs`) —
  a tracker-side hook under `.seed/scripts/`, wired on `PostToolUse`/`Bash`, watching the one
  struggle signal a hook can observe from `tool_input` alone: the same command re-run N times in one
  session. It would keep the count in the machine-local session store, gate on `readMemoryState` so
  an `inactive` repo stays silent, and emit a non-blocking `systemMessage` — trade-off: coverage of
  every path including ad-hoc work, at the cost of a heuristic that cannot distinguish TDD's normal
  red-green loop from grinding, plus a hook every consumer inherits through `.claude/settings.json`
  whether their repo wants it or not. Note that ticket 08's "no hooks in the write path" rule does
  **not** reach this option — that rule was about unattended auto-append, and an advisory hook makes
  no judgment and writes nothing. It stays out on the two grounds above, which are evidence-shaped
  and can be revisited once the log has content, rather than on a rule that was never about it.
- **Capture-then-curate** (a machine-local draft buffer, curated at close-out) — a cheap mid-flow
  capture writes a provisional note to a gitignored scratch buffer alongside the session store, and
  `/implement`'s close-out nudge becomes a curation step: read the drafts back, apply the four-part
  test then, promote survivors through `/remember`, discard the rest. Trade-off: it preserves the
  moment-of-cost detail that hindsight erases, at the cost of a second write surface to design,
  validate, gitignore, and ship — and a curate half that silently rots whenever a session ends
  without a close.
- **Broaden the seams only** (ticket 20's third candidate) — keep close-out timing, add nudges to the
  paths that lack one. Rejected rather than kept live: it is a strict subset of the recommended
  approach's placement work with the timing fix removed, and the timing fix is what ticket 20 exists
  for.

### User Stories

34. As an agent whose `/fix` guardrail just fired, I want to be asked whether the abandoned trace is
    worth keeping, so that the effort already burned produces something beyond a ticket body.
35. As an agent, I want that question asked at the stop rather than after the eventual fix, so that
    I judge the cost while it is still legible instead of in hindsight.
36. As an agent at a stop, I want to be asked only what is still open — is this non-derivable, could
    it recur — so that I am not re-litigating "was it costly" when the stop already settled that.
37. As an agent at a stop with no confirmed correction, I want to be told that `dead-end` and
    `gotcha` are the eligible types there, so that I do not log an unverified guess as a `recipe`.
38. As an agent who cannot build a feedback loop in `/diagnosing-bugs` Phase 1, I want a nudge at that
    stop, so that "the loop cannot be built, and here is why" survives for the next session that
    tries.
39. As an agent finishing `/diagnosing-bugs` Phase 6, I want the "what would have prevented this
    bug?" answer routed the same three ways as every other finding — `CONTEXT.md`, an ADR, or
    `/remember` — so that a real answer does not evaporate for lack of a home.
40. As an agent closing a ticket, I want `/implement`'s nudge to ask me to recall what I already
    flagged mid-flow rather than to assess cost from scratch, so that the close-out nudge stops
    competing with the stop-point nudges.
41. As an agent, I want at most one memory write per stop, so that a halted session does not turn
    into a transcript dump in the log.
42. As an agent working a claimed ticket, I want a nudge-driven entry to carry the claimed ticket's
    feature slug automatically, so that the entry is reachable from a future `seed:start` digest
    instead of landing feature-less and unreadable.
43. As an agent running `/fix` post-close, I want the feature slug taken from the originating ticket
    that `/fix` step 2 already resolves from the newest `Ticket:` trailer, so that a post-close nudge
    produces a reachable entry too.
44. As a maintainer, I want no nudge placed on a path where no feature slug is derivable until the
    write/read disagreement is settled, so that broadening coverage does not manufacture entries
    that no read surface can ever show.
45. As a maintainer, I want every new nudge to keep `/remember` as the only appender, so that there is
    still exactly one guardrail chokepoint to reason about.
46. As a maintainer, I want no nudge to write anything unattended, so that the log cannot fill with
    low-signal episode dumps from stops that happened to be uninteresting.
47. As a maintainer, I want the four-part capture-worthiness test to stay owned by `/remember` and
    unchanged, so that a higher-frequency nudge does not quietly lower the bar it feeds.
48. As a maintainer of a consumer project, I want the new nudges to reach my repo through the same
    `apply` that already ships the Skill set, so that a nudge designed here is not silently
    seedling-only.
49. As a maintainer whose project has memory `inactive` (the default), I want the nudges to cost me
    nothing beyond a sentence in a Skill I may never trip, so that adopting the template does not
    hand me machinery for a feature I have not turned on.
50. As a maintainer, I want the nudge text to route non-memory findings to `CONTEXT.md` or an ADR
    inline, exactly as ticket 14's nudges do, so that the nudge does not become a dumping ground for
    things with a better home.
51. As a maintainer, I want a Skill's stop list and its nudge to stay together, so that a future edit
    that deletes or rewrites a stop list does not silently orphan the nudge.
52. As an agent reading a nudge, I want it to be one sentence in the same register as the two that
    already exist, so that the Skill files stay instructions rather than a memo about memory.
53. As a maintainer, I want the digest's existing over-size hint to remain the bloat backstop, so
    that a trigger model that fires more often is still answerable to a mechanism that already
    ships.
54. As an agent halted by an `/orchestrate` stop-gate, I want the halt report's fixed template left
    alone, so that a run's transcript stays scannable and the nudge lives where the underlying Skill
    stopped instead.

### Implementation Decisions

**The trigger rule.** A nudge goes wherever a Skill enumerates a stop, abandonment, or escalation.
That is a placement rule, not a new mechanism: the Skill's own stop list is the detector, and the
nudge is one sentence appended to it. Every nudge site in this version is a list that already exists in
shipped Skill text.

**Nudge sites.** One: `/fix`'s guardrail section — a single nudge covering all four stop triggers,
placed with the "Where a stop lands" routing so it reads as part of what a stop produces. The Skill
keeps its existing structure; nothing is reordered. `/diagnosing-bugs` (user stories 38-39) is
deferred, not rejected: it is where the longest unrewarded struggles happen, so it is the first
candidate to add once there is evidence that a stop-point nudge produces entries worth having.

**Nudge shape.** One sentence per site, matching ticket 14's register — lean on the four-part test by
name rather than restating its criteria, route `CONTEXT.md`/ADR content inline, and name
`/remember` as the action. At a stop the sentence asks the two open criteria (non-derivable,
recurring) and names `dead-end`/`gotcha` as the eligible types; it does not ask whether the work was
costly.

**Type eligibility at a stop.** `dead-end` and `gotcha` only. `recipe` and a corrective `mistake`
require a confirmed correction, which a stop does not have, and `/remember`'s own "verified beats
guessed" rule already says to hold off in that case. This is guidance carried in the nudge text and in
`/remember`, not a new refusal in `seed-remember.mjs` — the script has no way to know it is being
called from a stop.

**One write per stop.** The nudge asks for a single entry, not one per failed attempt. A session that
trips two different stops may write two entries; a session that trips one stop twice writes one.

**Feature stamping.** A nudge-driven entry takes its `feature` from the same place the session already
knows it: the claimed ticket recorded in the machine-local session store when mid-ticket, and the
originating ticket `/fix` step 2 already resolves from the newest `Ticket:` trailer when post-close.
No nudge is placed where neither is available.

**The existing close-out nudges.** Both stay. `/implement`'s sentence is kept verbatim and extended
with a recall clause, so a run with stops is asked to recall them and a run without stops still gets
the original question; ticket 08's settled wording is added to, never rewritten. `/fix` step 6's
stays exactly as written — a verified root-cause fix is the confirmed-correction case that belongs
at close-out rather than at a stop.

**Skill-set contract.** A nudge naming only `/remember` leaves a Skill's harness-coupling status
unchanged; a nudge that also names a `.seed/` path flips an uncoupled Skill (`/diagnosing-bugs` is one
today) into the contract check's scope. This is moot for the single `/fix` site — `/fix` is already
harness-coupled — but the rule stands for the deferred sites: keep nudge text free of `.seed/` paths
so a Skill's coupling status is never changed as a side effect of adding a nudge.

**Distribution.** Skills ship wholesale through the manifest's `directories` tier, so a nudge added to
a `SKILL.md` reaches consumers with no manifest edit. This is the structural advantage over the hook
alternative, where a new hook file under a monitored directory fails the manifest-coverage test
until explicitly listed, and `.claude/settings.json` — which ships verbatim — has to gain the wiring
for every consumer at once.

**Sequencing.** This work is blocked by ticket 19. A nudge on a path that cannot stamp a `feature`
manufactures entries the digest excludes by construction — the agent does the work of judging and
writing, and the lesson is unreachable forever. Ticket 19 settles whether `feature` becomes required
on write or feature-less entries become repo-global; either answer makes stop-point nudges safe, and
neither is this feature's to decide.

**Local mirror.** This repo's own sessions read `.claude/skills/`, a generated mirror of `skills/`,
so nudge edits are not live in seedling itself until the mirror is regenerated. Source of truth stays
`skills/`.

**Docs.** `docs/agents/memory.md`'s "Writing: `/remember`" section gains the trigger rule and the
type-eligibility split; `docs/WORKFLOW.md`'s existing memory line needs no change beyond noting that
nudges exist at stops as well as at close-out. Per ADR 0005, no nudge and no doc line may name a
mechanism that does not ship.

### Testing Decisions

A good test here checks that a nudge is _present where the design says it is_, not that a model obeyed
it — obedience is unobservable, and ticket 14 shipped with exactly that limitation, verified only by
reading the two files it edited.

- **Prior art for the manual half:** ticket 14's own acceptance criteria were verified by reading
  the file, the same way `docs/agents/quality-gate-hooks.md` documents manual verification for hook
  wiring. That remains the check for nudge wording and placement.
- **A nudge-presence test is worth adding this time,** because the failure mode is new: story 51's
  orphaning — a future edit rewrites a Skill's stop list and the nudge silently goes with it. A small
  `node:test` assertion under `scripts/lib/` asserting `/fix`'s guardrail section still contains a
  `/remember` reference catches deletion at the only rail this repo has. One site means one
  assertion; it grows a row per site if the deferred ones land.
  It follows the maintainer-only test precedent already in the manifest's `exclude` tier (the
  `*-parity.test.mjs` family): it asserts against seedling's own Skill text, which a consumer is
  free to edit, so it must not ship.
- **Automated rail already in place:** `scripts/check-skills-contract.mjs` runs on the `Stop` gate
  and catches a dangling `/skill` reference in a harness-coupled Skill, so a nudge pointing at a Skill
  which stops shipping fails there without new work.
- **No new test infrastructure.** Everything above rides `npm run test:scripts` in `GATE_STEPS`,
  the only enforcement rail available — this repo has no CI.

### Out of Scope

- **Any second appender to `.seed/memory/log.jsonl`.** `/remember` stays the single write path, and
  no nudge writes unattended. This is the shipped v1 line and this extension does not move it.
- **Changing the four-part capture-worthiness test.** The nudge narrows _which questions are still
  open at a stop_; it does not weaken the bar `/remember` applies.
- **A nudge in `/grill-with-docs`.** A grill round that discards a design direction already has a
  documented home for it: an ADR's "Considered Options", which is where `/remember` step 1 routes a
  hard decision anyway.
- **A nudge in `/orchestrate` §7.** Its halt report is a deliberately fixed, terse template, and three
  of its five stop-gates fire because a Skill underneath already stopped — where the nudge lives.
- **A hook that appends, blocks, or interrupts.** Any hook explored here would emit an advisory
  `systemMessage` at most, never a blocking decision.
- **Retrieval changes.** Nothing here alters `buildDigest`, the digest's feature filter, or the
  `seed:start` read seam.
- **Resolving whether feature-less entries should be repo-global.** That is ticket 19's job; this
  extension depends on it rather than deciding it, and is blocked by it.
- **A nudge in `/diagnosing-bugs`.** Deferred to a later version rather than ruled out — see "Nudge
  sites" above. User stories 38-39 describe the want; nothing here delivers it.
- **Enforcing type eligibility in `seed-remember.mjs`.** Ruled out on inspection: the script
  receives a JSON entry with no notion of what prompted the call, so enforcement would rest on an
  agent-supplied provenance field. A self-reported field polices nothing an agent could get wrong in
  the first place.

### Further Notes

- **Firmest parts.** The placement rule and the `/fix` guardrail nudge site: the stop lists are real,
  enumerated, shipped text, and ticket 20 names the `/fix` guardrails as the specific untapped
  moment. The distribution analysis is verified rather than assumed.
- **The hook alternative was checked against what this harness actually exposes,** not assumed. The
  events proven in this repo are `SessionStart`, `SubagentStart`, `PreToolUse`, `PostToolUse`, and
  `Stop`. Every hook here reads `tool_input` only; none reads a tool's _response_, so a detector
  built on "the command failed" would rest on a payload field this repo has never exercised. That is
  why the alternative is scoped to repeated identical commands, and why it is an alternative rather
  than the recommendation.
- **Cross-bundle imports constrain the hook alternative.** `.claude/hooks/` and `.seed/` ship as
  independently copyable bundles, which is why the hooks tree carries its own duplicate of the
  session-store reader guarded by a parity test. A memory-aware hook would have to live under
  `.seed/scripts/` — the documented precedent for tracker-specific hooks — or pay for a third
  duplicate-plus-parity pair.
- **Shakiest parts.** The deferred `/diagnosing-bugs` sites were the thinnest part of the
  exploration — that Skill has more candidate stop moments than the two named in stories 38-39 (a
  falsified hypothesis in Phase 4, a missing test seam in Phase 5), and picking two was a judgment
  made from reading the Skill rather than from any record of how it is used. Deferring them means
  that judgment does not have to be made yet. The nudge-presence test is likewise a proposal with
  no direct precedent.
- **This extension deliberately does not write the nudge sentences.** Ticket 14 shows why: its exact
  wording was settled in a grilling ticket before implementation, and wording is the part most worth
  co-authoring rather than inheriting from an exploration pass.
