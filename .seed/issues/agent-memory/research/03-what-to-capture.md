# What a learning-loop memory should capture

Research for ticket `03-what-a-learning-loop-should-capture`. Content-selection
only — what deserves to be an entry. Mechanics (storage, retrieval, pruning) are
ticket 02.

The whole point of this log is a learning loop: a fresh agent inherits the
mistakes and dead-ends of the agents before it instead of paying to rediscover
them. So the selection test is not "is this true?" — most true things are
noise. The test is "would a future agent, at the moment it is about to make the
same wrong move, be saved by having read this?" Everything below serves that
one test.

## 1. What prior art actually stores

The reusable-memory systems converge on a narrow answer: store the **corrected
lesson**, not the episode. They differ mostly in how aggressively they distil.

**Reflexion** stores "reflective text in an episodic memory buffer" — verbal
self-reflection generated after a failed trial. The reflection is not a log of
what happened; it diagnoses the mistake _and_ prescribes the fix. Its own
AlfWorld example: "my plan was to find a mug then find and use a desklamp.
However, the task says to examine the mug with the desklamp. I should have
looked for the desklamp first, then looked for the mug." Note the shape:
_what I did → why it was wrong → what to do instead_. The buffer is tiny on
purpose — "we truncate the agent's memory to the last 3 self-reflections" and
the max stored experiences Ω is "usually set to 1-3." High-signal by
construction: only failures produce entries, and only the last few survive.
Source: <https://arxiv.org/abs/2303.11366>

**ExpeL** extracts natural-language _insights_ two ways: by comparing a
success/failure trajectory pair for the same task ("comparison offers a concrete
understanding of the agent's shortcomings, highlighting the correct and
incorrect actions"), and by mining patterns "within a set of successful
trajectories from different tasks" to find reusable good practices. Crucially it
does **not** keep every insight. An LLM curates the set with four operations —
ADD, UPVOTE/EDIT, DOWNVOTE, REMOVE — and an importance count: "A newly added
insight will have an initial importance count of two... increment if...
UPVOTE or EDIT... decrement when DOWNVOTE is applied. If an insight's importance
count reaches zero, it will be removed." Insights that don't recur get voted
out; the log is self-pruning toward what generalises. Example stored insights:
"break down complex questions into simpler queries," "consider the answer might
be in the observations already made." Source:
<https://arxiv.org/abs/2308.10144>

**Generative Agents** score every observation for _importance_ before it earns
weight, on a 1-10 scale: "1 is purely mundane (e.g., brushing teeth, making bed)
and 10 is extremely poignant (e.g., a break up, college acceptance)." Mundane
events score ~2 and are effectively down-weighted out of retrieval; only
poignant ones surface later. Separately, **reflections** are "higher-level, more
abstract thoughts" synthesised from many base observations — the log distils
raw events into transferable conclusions rather than keeping the raw stream at
full weight. The lesson for us: an explicit "how significant is this?" gate is a
first-class part of the design, not an afterthought. Source:
<https://arxiv.org/abs/2304.03442>

**Voyager** stores skills — but only _verified_ ones. A program is committed to
the skill library only "at which point we commit the program to the skill
library" after self-verification passes; failed programs are never stored. The
payoff is explicit: verified, compositional skills "compound the agent's
abilities rapidly and alleviate catastrophic forgetting" and avoid compounding
errors. The lesson for us: a _confirmed_ fix ("X works, and here's the code")
is worth storing; an unverified guess is not — an unverified guess is exactly
the dead-end the next agent has to re-test anyway. Source:
<https://arxiv.org/abs/2305.16291>

## 2. What human post-mortem practice stores

**Google SRE — blameless postmortems.** A postmortem is "a written record of an
incident, its impact, the actions taken to mitigate or resolve it, the root
cause(s), and the follow-up actions to prevent the incident from recurring." Two
things transfer directly:

- **Not every event earns one.** Google defines _trigger criteria before
  incidents occur_ — user-visible degradation past a threshold, data loss, an
  on-call intervention (rollback/reroute), monitoring that failed to catch
  something. Ordinary, expected, self-resolved events do not get a postmortem.
  That is the signal gate: a fixed, agreed list of what counts as
  capture-worthy, decided in advance so it isn't a judgement call in the moment.
- **Blameless framing.** Assume "everyone involved in an incident had good
  intentions and did the right thing with the information they had," and
  investigate "the systematic reasons why an individual or team had incomplete
  or incorrect information" — because "you can't 'fix' people, but you can fix
  systems and processes." For an agent log this means: record the _systemic_
  cause (the doc was ambiguous, the script's error message was misleading, the
  path is non-obvious), not "an agent was dumb." A systemic entry is reusable;
  a blame entry is noise.

Source: <https://sre.google/sre-book/postmortem-culture/>

**NASA — the three tests for a lesson.** A lesson learned must be **significant**
(real or assumed impact on operations), **valid** (factually correct), and
**applicable** (identifies "a specific design, process, or decision that reduces
or eliminates the potential for failures... or reinforces a positive result").
This is the cleanest capture-worthiness test in the literature, and it maps onto
ours below almost verbatim. Source:
<https://appel.nasa.gov/lessons-learned/lessons-learned-lifecycle-and-highlights/>,
<https://en.wikipedia.org/wiki/Lessons_learned>

**Why lessons-learned repositories fail.** The dominant failure mode is a
write-only firehose of vague observations nobody reuses: "Many teams record
vague observations that fail to aid future projects," and entries logged too
late "lose clarity." The fix is the same every source names — each entry must
end in _specific, actionable guidance_ on what to replicate, avoid, or adjust,
with enough context (what, why it mattered, impact) to be trusted later. A log
of observations without corrections is the anti-pattern this whole effort exists
to avoid. Source: <https://plane.so/blog/how-to-document-lessons-learned-from-projects>

## 3. Capture-worthiness test (the signal gate)

An entry earns its place only if it passes **all four**. This is NASA's triad
plus the one criterion an _agent_ log needs that a human one assumes:

1. **Costly** — rediscovering it costs real work: a wrong turn, a failed run, a
   long search, a wasted branch. (NASA "significant.") A fact that cost nothing
   to learn saves nothing by being stored.
2. **Non-derivable** — it is _not_ already sitting in the repo where the next
   agent will look. Not in `CONTEXT.md`, not in an ADR, not in the code, not
   recoverable from `git log`. If a future agent would find it by ordinary
   reading, the entry is a duplicate, and duplicates rot out of sync with their
   source.
3. **Actionable** — it names the concrete correction: do X instead of Y, avoid
   Z because W. (NASA "applicable"; SRE "follow-up actions.") An entry that
   states a problem without its resolution just re-scares the next agent.
4. **Recurring or likely-to-recur** — a future agent could plausibly hit this
   same wall. A one-off tied to a single throwaway state can't transfer. (This
   is ExpeL's importance-count logic and Generative Agents' poignancy score:
   what doesn't generalise gets voted/decayed out.)

Verified beats guessed (Voyager): prefer entries where the correction was
confirmed to work over untested hunches.

## 4. Categories a learning-loop entry should capture

Each category is a shape that reliably passes the four-part test. Every one
carries **both halves** — the trap _and_ the way out — because half an entry
(the trap alone) just transmits fear, and the other half (the fix alone) has no
trigger telling the next agent when it applies.

- **Mistake + correction.** A wrong move an agent made and the specific fix.
  _"I did X, it failed because Y, do Z instead."_ The Reflexion shape. This is
  the core case the loop exists for.
- **Abandoned approach + why.** A plausible-looking path that was tried and
  dead-ended, plus the reason it can't work — so the next agent doesn't re-walk
  it. _"Tried A to achieve G; abandoned because B; use C."_ Without the _why_,
  the next agent reasonably re-tries A.
- **Non-obvious repo fact (gotcha).** A true constraint of this codebase that
  is real, costly to hit, and _not_ written down where you'd look — an implicit
  ordering, a script that silently truncates, a hook that fires on Write/Edit
  but not Bash, a path that must exist first. _"Beware X; the reason is Y; do Z."_
  (The repo already has instances of exactly this shape — e.g. the `--note` /
  newline-truncation trap and the `sed`-bypasses-the-index-hook gotcha — which
  is what makes them good models, not things to re-store.)
- **Confirmed working recipe.** A verified solution to a fiddly, recurring task
  worth not re-deriving — the Voyager verified-skill shape. Store only if it was
  confirmed to work and the derivation was expensive.
- **Cross-task good practice.** A pattern that paid off across more than one
  task, earned by recurrence rather than asserted once — ExpeL's cross-task
  insight. The category most prone to becoming vague platitude ("write tests");
  admit it only when it's specific to this repo and demonstrably recurred.

## 5. What to explicitly NOT store

- **Transient / session-local state.** What an agent is doing right now, current
  branch, in-progress scratch. It's stale before the next agent reads it; the
  memory is a long-lived learning store, not a scratchpad.
- **Restatements of durable surfaces already in the repo.** Domain vocabulary
  lives in `CONTEXT.md`; hard decisions and their rationale live in `docs/adr/`;
  _why a given line of code exists_ lives in closure notes and `Ticket:`
  trailers. The map is explicit that memory "holds the ephemeral, granular
  learnings those deliberately drop" — so copying a definition, a decision, or a
  design rationale into the log creates a second copy that drifts out of sync.
  If a finding is durable and general enough to belong in an ADR or
  `CONTEXT.md`, it belongs _there_, not here (promoting recurring log findings
  into those surfaces is the map's "Distilling" follow-on, out of this ticket's
  scope).
- **Anything trivially derivable from git or the code.** Who changed what and
  when (`git log`/`blame`), what a function does (read it), what files exist
  (list them). If the next agent recovers it by ordinary reading, the entry is
  pure duplication.
- **Secrets and business-internals.** Credentials, tokens, keys, private URLs,
  customer/business specifics. This is a committed log; guardrailing this out is
  ticket 01's job, but as a _content_ rule it is an absolute never-store, not a
  judgement call.
- **Blame and affect.** "An agent messed up," frustration, narrative colour.
  Per SRE, record the systemic cause, not the actor. Blame doesn't transfer into
  an action.
- **Unverified speculation dressed as fact.** A guess that was never confirmed
  is a dead-end the next agent still has to test — store it only framed
  honestly as "suspected, unverified," if at all. (Voyager stores only verified
  skills for exactly this reason.)

## 6. How to phrase an entry so a future agent can act

The corrected lesson, not the episode. A usable entry answers three questions in
order:

1. **Trigger** — when does this apply? The situation a future agent will be in
   when this matters ("when editing an issue file via Bash/sed...").
2. **Lesson** — the trap and its cause ("...the INDEX regen hook doesn't fire,
   so the index goes stale silently").
3. **Correction** — the concrete next action ("...run `node
.seed/scripts/seed-index.mjs` by hand afterward").

Rules of thumb, drawn from the sources:

- **Both halves, always.** Mistake _and_ correction; abandoned approach _and_
  why. (Reflexion, ExpeL, SRE follow-up actions.)
- **Specific over general.** "Break down complex questions into simpler queries"
  beats "be careful with questions." Vague entries are the documented reason
  lessons-learned logs go unused.
- **Self-contained.** Readable without the originating session's context — the
  agent that reads it wasn't there. (This mirrors the repo's own rule that a
  spawned-task prompt must stand alone.)
- **Systemic, not personal.** Name the doc/script/path that misled, not the
  agent that was misled.
- **Written at the moment of learning**, while the detail is sharp — the
  human-practice sources flag late capture as a top cause of uselessness.

## Sources

- Reflexion — <https://arxiv.org/abs/2303.11366>
- ExpeL — <https://arxiv.org/abs/2308.10144>
- Generative Agents — <https://arxiv.org/abs/2304.03442>
- Voyager — <https://arxiv.org/abs/2305.16291>
- Google SRE, "Postmortem Culture: Learning from Failure" —
  <https://sre.google/sre-book/postmortem-culture/>
- NASA APPEL, Lessons Learned lifecycle & highlights —
  <https://appel.nasa.gov/lessons-learned/lessons-learned-lifecycle-and-highlights/>
- "Lessons learned" (significant/valid/applicable criteria) —
  <https://en.wikipedia.org/wiki/Lessons_learned>
- On lessons-learned documentation quality and reuse failure —
  <https://plane.so/blog/how-to-document-lessons-learned-from-projects>
