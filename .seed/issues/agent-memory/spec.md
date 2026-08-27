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
- Optional on lesson records: `feature` (the primary retrieval key), `tags`
  (free-form, lowercase-kebab convention, not enforced), `session`.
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
- Digest inputs: the log filtered by the claimed ticket's `feature`, with
  live `supersede`/`tombstone` control records applied and duplicates
  collapsed by `id`, sorted newest-first by `ts`. Printed nothing when state
  is `inactive`.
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
