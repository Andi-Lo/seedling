# Agent-loop stop gates and human-in-the-loop escalation — findings

Research feeding the `/orchestrate` skill spec (`.seed/issues/orchestration-skill/spec.md`,
Design §6, "Stop-gate triggers"). Question: how do primary sources — official docs, SDK
source, and specs — define when an autonomous or semi-autonomous agent loop should halt and
hand control back to a human, as opposed to retrying or guessing past the obstacle? Every
claim below is cited to a primary source and, where the source is a doc page, to the exact
quoted text.

---

## 1. Claude Agent SDK — the loop's own built-in limits

Primary source: <https://code.claude.com/docs/en/agent-sdk/agent-loop>

**Turn and budget caps are the SDK's only unconditional stop mechanism.** The loop "runs
until Claude produces output with no tool calls" with no limit unless you set one: "Without
limits, the loop runs until Claude finishes on its own, which is fine for well-scoped tasks
but can run long on open-ended prompts… Setting a budget is a good default for production
agents." Two caps are offered, and they compose independently:

- `max_turns` / `maxTurns` — "counts tool-use turns only."
- `max_budget_usd` / `maxBudgetUsd` — a spend threshold; "the budget cap covers
  [subagents](https://code.claude.com/docs/en/agent-sdk/subagents): their spend counts toward
  the total. Once spend reaches the cap, spawning another subagent fails with `Budget limit
reached`, and Claude Code stops any background subagents still running."

**When either fires, the loop terminates into a typed, inspectable result — not a silent
death.** The `ResultMessage.subtype` is "the primary way to check termination state":

| subtype                               | What happened                                                  | `result` available? |
| ------------------------------------- | -------------------------------------------------------------- | ------------------- |
| `success`                             | Claude finished the task normally                              | Yes                 |
| `error_max_turns`                     | Hit `maxTurns` before finishing                                | No                  |
| `error_max_budget_usd`                | Hit `maxBudgetUsd` before finishing                            | No                  |
| `error_during_execution`              | An error interrupted the loop (API failure, cancelled request) | No                  |
| `error_max_structured_output_retries` | No valid structured output within the retry limit              | No                  |

A single-shot `query()` call additionally _raises_ after yielding that result, with a
message such as `Reached maximum number of turns` — deliberately, so a caller that doesn't
wrap the loop in a try block doesn't silently swallow the halt.

**This is a pure resource circuit breaker, not a judgment one.** Nothing here inspects
_why_ the loop is still running at turn 30 — it fires on the count alone. The SDK's
judgment-based stop mechanisms are permissions, hooks, and the classifier (§§2–3 below), not
`max_turns`.

## 2. Claude Agent SDK — permissions, hooks, and the human-approval surface

Primary sources: <https://code.claude.com/docs/en/agent-sdk/permissions>,
<https://code.claude.com/docs/en/agent-sdk/hooks>,
<https://code.claude.com/docs/en/agent-sdk/user-input>

**Every tool call is evaluated through a fixed six-step order** — hooks → deny rules → ask
rules → permission mode → allow rules → `canUseTool` callback — documented explicitly as
"How permissions are evaluated." Two of those steps are the SDK's human-in-the-loop
primitives:

- **Hooks** "can deny the call outright or pass it on," and the docs name this pattern
  directly: with hooks you can "**Require human approval** for sensitive actions like
  database writes or API calls." A `PreToolUse` hook denial is "not skip[ped by]… the deny
  and ask rules below" and applies "even in `bypassPermissions` mode" — hooks are the one
  layer no permission mode can bypass.
- **`canUseTool`** is "a real, deterministic backstop for when your policy needs judgment a
  static rule cannot express" — application code that pauses the tool call and can approve,
  deny, modify the input, or "redirect Claude entirely" via streaming input. Critically: "The
  callback can stay pending indefinitely. Execution remains paused until your callback
  returns" — an unbounded wait is the documented default for a human-approval gate, not a
  timeout-and-proceed.

**A second, separate mechanism exists purely for ambiguity, not permission: `AskUserQuestion`.**
Per the user-input doc, Claude calls it "when it needs more direction on a task with multiple
valid approaches" — structured, 1–4 questions with 2–4 options each, routed through the same
`canUseTool` callback but distinguished by `tool_name == "AskUserQuestion"`. This is
Anthropic's own named primitive for exactly the "real architectural choice… between valid
alternatives" case in the spec's draft stop-gate list.

**Directly relevant to a subagent-based orchestrator: this primitive is unavailable to
subagents.** The docs state under Limitations: "`AskUserQuestion` is not currently available
in subagents spawned via the Agent tool." A subagent that hits genuine ambiguity has no
documented way to pause and ask a human directly — it can only surface the ambiguity in its
final report and let the orchestrating session (which does have `AskUserQuestion` and
`canUseTool`) decide. This corroborates routing ambiguity-detection to the orchestrator's
review step rather than expecting a spawned ticket-subagent to resolve it interactively.

**Hooks document their own limits on reliability, worth noting for a design that leans on
them:** "Hooks may not fire when the agent hits the `max_turns` limit because the session
ends before hooks can execute" — a resource-cap stop can pre-empt a judgment-based hook.

## 3. Claude Code auto mode — a documented, numeric "circuit breaker" for repeated failures

Primary source: <https://code.claude.com/docs/en/permission-modes>
("Eliminate permission prompts with auto mode")

Auto mode routes ungoverned actions to a second classifier model rather than a human, but its
fallback behavior is the single clearest primary-source precedent for a _consecutive-failure
threshold_ triggering a hard stop:

> "**Repeated blocks**: if the classifier blocks an action 3 times in a row or 20 times
> total, auto mode pauses and Claude Code resumes prompting. Approving the prompted action
> resumes auto mode. These thresholds are not configurable. Any allowed action resets the
> consecutive counter, while the total counter persists for the session."

Two independent counters — a small _consecutive_ cap (3) and a larger _session-total_ cap
(20) — either of which demotes the loop from autonomous back to human-gated. This is a
different shape from a simple 2-strikes-and-stop: it also protects against many isolated,
non-consecutive failures accumulating unnoticed.

Separately, Anthropic's own docs use the term "circuit breaker" for a structural,
non-negotiable stop: the critical-path removal guard (blocking `rm -rf /` even under
`bypassPermissions`) is described as "This circuit breaker guards against model error." That
one isn't a counter — it's a class of action no retry count earns automatic approval for,
which is a distinct pattern from the counted-failures case (worth distinguishing: _retry
budget_ vs _unconditional escalation class_).

## 4. Claude Messages API — `stop_reason` values relevant to loop control

Primary source: <https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons>

Most `stop_reason` values (`end_turn`, `stop_sequence`, `tool_use`) are routine turn-taking,
not stop-gate material. Two are directly relevant to when a loop should stop guessing:

- **`pause_turn`** — "Returned when the server-side sampling loop reaches its iteration limit
  while executing server tools such as web search. The default limit is 10 iterations per
  request." This is a hard, undocumented-as-configurable iteration cap on Anthropic's own
  _server-side_ agent loop (distinct from the client-side `max_turns` in §1) — the same
  "runaway loop needs a hard ceiling" instinct, baked into the API itself.
- **`refusal`** — "Claude declined to generate a response. Safety classifiers return this
  stop reason as a normal HTTP 200 response, not an error." Framed explicitly as not a bug to
  retry past — "the `stop_details` object identifies the policy category that triggered it."

Neither is a judgment-based "this looks ambiguous" signal — both are hard technical/policy
boundaries, included here because they show Anthropic drawing a firm line between "loop needs
more turns" (retry) and "loop hit a wall" (stop and surface).

## 5. Anthropic engineering guidance — checkpoints, ground truth, and stop conditions as design principles

Primary sources: <https://www.anthropic.com/engineering/building-effective-agents>,
<https://www.claude.com/blog/getting-started-with-loops>

**"Building Effective Agents"** states the general design principle behind all the
mechanisms above, independent of any specific SDK feature:

> "Agents can then pause for human feedback at checkpoints or when encountering blockers."

> "During execution, it's crucial for the agents to gain 'ground truth' from the environment
> at each step (such as tool call results or code execution) to assess its progress."

> "The task often terminates upon completion, but it's also common to include stopping
> conditions (such as a maximum number of iterations) to maintain control."

> "We recommend extensive testing in sandboxed environments, along with the appropriate
> guardrails."

The pairing of "checkpoints or blockers" (judgment-based) with "maximum number of iterations"
(resource-based) as the two named stopping-condition families maps directly onto the two
mechanism classes found across every other source in this research: a hard numeric cap, and a
judgment gate for ambiguity/blockers.

**"Loop engineering: getting started with loops"** (Anthropic's later, loop-specific guidance)
gives the same split operational shape for Claude Code loops specifically:

- **Turn-based loops** stop when "Claude judges it has completed the task or needs additional
  context" — i.e., the model's own judgment ends the loop, with a human reading the result
  each time.
- **Goal-based loops** stop on "goal achieved OR maximum number of turns reached," with "an
  evaluator model check[ing] your condition and send[ing] it back to work until the goal is
  met or a number of turns you define is reached" — a documented pattern of _automated
  re-review with a numeric ceiling_, structurally close to the orchestrator's "review → fail →
  `/fix` → re-review, capped at two failures" loop in spec.md §5.
- The guidance explicitly favors deterministic, pre-declared stop criteria over vague ones:
  "Define clear success and stop criteria," with the worked example "get the homepage
  Lighthouse score to 90 or above, stop after 5 tries" — a success threshold paired with an
  attempt cap in the same breath.

## 6. LangGraph — `interrupt()` as the general-purpose human-in-the-loop primitive

Primary source: <https://docs.langchain.com/oss/python/langgraph/interrupts>

LangGraph's model separates two interrupt mechanisms and explicitly deprecates one for this
use case:

> "Unlike static breakpoints (which pause before or after specific nodes), interrupts are
> **dynamic**: they can be placed anywhere in your code and can be conditional based on your
> application logic."

Static `interrupt_before`/`interrupt_after` breakpoints exist but the docs say they are "not
recommended for human-in-the-loop workflows" — the documented best practice is a
_conditional_, code-level decision to pause, not a fixed graph position. This is a direct
precedent for stop-gates that are _conditions evaluated during execution_ (as the spec's
draft bullets are) rather than fixed checkpoints after every ticket.

Mechanically: `interrupt()` suspends "at the exact point where `interrupt()` is called,"
state is saved via a mandatory checkpointer, "graph waits indefinitely until you resume
execution with a response," and resuming happens via `Command(resume=value)`. The
"waits indefinitely" behavior matches the Claude Agent SDK's `canUseTool` callback (§2)
exactly — both frameworks treat "pause and wait for a human, no timeout" as the default
shape of a human-in-the-loop gate, not "pause, wait N minutes, then proceed."

Documented trigger conditions for using an interrupt: "Pause before executing critical
actions (API calls, database changes, financial transactions)," review/editing LLM outputs,
tool-call validation, and input-validation loops — i.e., irreversibility and correctness-risk
are the named reasons to gate, not ambiguity per se. LangGraph's documented case for pausing
is narrower than the spec's draft list: it's about _validating an action before it runs_, not
about _the plan itself being underdetermined_.

## 7. OpenAI Agents SDK — turn caps, guardrail tripwires, and approval interruptions

Primary sources: source code at
<https://github.com/openai/openai-agents-python> (`src/agents/run.py`, `run_config.py`,
`exceptions.py`, read at commit reachable from `main`), and
<https://openai.github.io/openai-agents-python/guardrails/>

**Turn cap.** `Runner.run`'s docstring, read directly from `src/agents/run.py`:

> "The agent will run in a loop until a final output is generated. The loop runs like so:
>
> 1. The agent is invoked with the given input. 2. If there is a final output… the loop
>    terminates. 3. If there's a handoff, we run the loop again, with the new agent. 4. Else, we
>    run tool calls (if any), and re-run the loop. In two cases, the agent may raise an
>    exception: 1. If the max_turns is exceeded, a MaxTurnsExceeded exception is raised unless
>    handled. 2. If a guardrail tripwire is triggered, the matching tripwire exception is raised,
>    e.g. `InputGuardrailTripwireTriggered` or `OutputGuardrailTripwireTriggered`."

The default is defined in source as `DEFAULT_MAX_TURNS = 10`
(`src/agents/run_config.py`, <https://github.com/openai/openai-agents-python/blob/main/src/agents/run_config.py>)
— an order of magnitude lower than the Claude Agent SDK's "no limit unless you set one"
default (§1), i.e. OpenAI's SDK treats a low turn ceiling as the safe default, Anthropic's
treats an explicit budget as an opt-in best practice.

**Guardrail tripwires are a distinct, judgment-adjacent stop mechanism**, separate from the
turn cap:

> "If an agent input or output fails a guardrail, the guardrail can signal this with a
> tripwire. The runner immediately raises an `InputGuardrailTripwireTriggered` or
> `OutputGuardrailTripwireTriggered` exception and halts agent execution."

Guardrails run a purpose-built check function (which can itself be model-based) against
input or output and halt on a boolean signal — architecturally the closest documented OpenAI
analogue to "the orchestrator's review finds a requirement that's ambiguous": a
non-turn-count-based check that can veto continuation.

**Tool-level approval interruptions** (`needsApproval`, human-in-the-loop guide) pause the
whole run for a specific tool call, distinct from both of the above:

> "`Agent.as_tool(..., needs_approval=...)` uses the same approval flow as `function_tool`…
> If approval is required, the run pauses and pending items appear in `result.interruptions`;
> then use `result.to_state()` and resume after calling `state.approve(...)` or
> `state.reject(...)`."

This is OpenAI's equivalent of the Claude Agent SDK's `canUseTool` (§2): a specific,
named-in-advance set of actions is flagged as approval-required, and the run serializes its
state so approval can even happen "in a different process or after server restart" —
production-grade support for a pause that outlives the running process, which the spec's
in-session `/orchestrate` design doesn't need but is worth naming as the documented ceiling
of how durable this pattern gets built.

## 8. Model Context Protocol — elicitation as a mid-tool-call human-input gate

Primary source (spec, "MUST"/"SHOULD" normative language):
<https://modelcontextprotocol.io/specification/draft/client/elicitation>

MCP's elicitation is not an agent-loop stop-gate in the orchestrator's sense (it's a
server-to-user request nested inside a single tool call, not a whole-loop halt), but it
establishes a normative **three-action response model** worth naming because "halt and ask a
human" always resolves to one of exactly these three outcomes here:

> "**Accept** (`action: "accept"`): User explicitly approved and submitted with data…
> **Decline** (`action: "decline"`): User explicitly declined the request… **Cancel**
> (`action: "cancel"`): User dismissed without making an explicit choice."

The spec is explicit that servers must handle all three differently — decline is not the same
as cancel, and neither is silently treated as accept. It also states the failure-handling
norm directly: "Servers **SHOULD NOT** assume that elicitation requests will always succeed,
and **MUST** handle cases where the user declines or cancels the elicitation, or where the
client fails to process the request" — i.e., a human-in-the-loop gate's contract must define
what happens on _every_ terminal human response, not just approval.

## 9. AutoGPT (classic) — cycle budgets and a hard consecutive-failure cap, read from current source

Primary source: `classic/original_autogpt/autogpt/app/main.py` in
<https://github.com/Significant-Gravitas/AutoGPT> (master branch).

AutoGPT's classic agent loop (still in the maintained repo, not an archived snapshot) encodes
exactly the two stop-mechanism families seen elsewhere, in application code rather than
framework docs:

**A cycle budget**, resolved once per task and decremented per cycle:

```python
def _get_cycle_budget(continuous_mode: bool, continuous_limit: int) -> int | float:
    # If a limit is set, use it; otherwise run indefinitely.
    if continuous_limit:
        return continuous_limit
    return math.inf
```

(<https://github.com/Significant-Gravitas/AutoGPT/blob/master/classic/original_autogpt/autogpt/app/main.py#L594-L600>)

**A hard 3-consecutive-failure cap that terminates the agent outright** — the closest
primary-source precedent found for the spec's "two consecutive review failures" bullet:

```python
consecutive_failures = 0
while cycles_remaining > 0:
    ...
    try:
        action_proposal = await agent.propose_action()
    except InvalidAgentResponseError as e:
        logger.warning(f"The agent's thoughts could not be parsed: {e}")
        consecutive_failures += 1
        if consecutive_failures >= 3:
            logger.error(
                "The agent failed to output valid thoughts"
                f" {consecutive_failures} times in a row. Terminating..."
            )
            raise AgentTerminated(
                "The agent failed to output valid thoughts"
                f" {consecutive_failures} times in a row."
            )
        continue
    ...
    consecutive_failures = 0  # reset on any success
```

(<https://github.com/Significant-Gravitas/AutoGPT/blob/master/classic/original_autogpt/autogpt/app/main.py#L680-L711>)

`AgentTerminated` is a dedicated exception type — "The agent terminated or was terminated"
(<https://github.com/Significant-Gravitas/AutoGPT/blob/master/classic/forge/forge/utils/exceptions.py#L60-L65>)
— distinct from the ordinary end-of-task path, i.e. the codebase treats "N failures in a row"
as a different kind of stop than "task finished," structurally identical to the spec's
proposal to trip a stop-gate rather than a normal ticket close.

Note the cap chosen here is **3**, not 2 — one data point against, not for, tightening the
spec's "two consecutive failures" to match; it shows 2 is already on the stricter end of what
shipped systems use for this exact failure-counting pattern, not an outlier past what's been
tried.

AutoGPT's Ctrl+C handler is also worth noting as a distinct manual-interrupt path layered on
top of the cycle budget — `graceful_agent_interrupt` sets `cycles_remaining = 1` on first
signal (finish the current cycle, then stop) and raises `AgentTerminated` on a second signal
during shutdown — i.e., a human-initiated interrupt is handled as a _graceful drain_, not an
immediate kill, mirroring how the spec's design leaves a halted ticket "at its current,
non-terminal `Status:`" rather than forcing a state.

## 10. Microsoft AutoGen / AG2 — a per-agent human-input policy as a first-class constructor parameter

Primary source: <https://microsoft.github.io/autogen/0.2/docs/reference/agentchat/conversable_agent/>
(`ConversableAgent` docstring)

AutoGen encodes the "how often should a human be consulted" decision as one enum-typed
parameter, `human_input_mode`, with three values and precisely specified stop semantics for
each:

> "(1) When `"ALWAYS"`, the agent prompts for human input every time a message is received.
> Under this mode, the conversation stops when the human input is `"exit"`, or when
> `is_termination_msg` is `True` and there is no human input. (2) When `"TERMINATE"`, the
> agent only prompts for human input only when a termination message is received or the
> number of auto reply reaches the `max_consecutive_auto_reply`. (3) When `"NEVER"`, the agent
> will never prompt for human input. Under this mode, the conversation stops when the number
> of auto reply reaches the `max_consecutive_auto_reply` or when `is_termination_msg` is
> `True`."

`TERMINATE` mode is the closest documented analogue to the orchestrator's default posture
(run autonomously; only surface a human at specific trip conditions): it composes exactly two
trigger types — a **content-based termination signal** (`is_termination_msg`, a
user-supplied classifier function over the message) and a **numeric ceiling**
(`max_consecutive_auto_reply`, "the maximum number of consecutive auto replies… When set to
0, no auto reply will be generated"). AutoGen ships no built-in "ambiguous requirement"
detector — that logic is entirely pushed into the caller-supplied `is_termination_msg`
function, i.e. the framework provides the _plumbing_ for a judgment-based stop condition but
not the _judgment_ itself, same division of labor the spec's stop-gate list assumes for the
orchestrator's own review step.

---

## 11. Cross-source comparison

| Source                  | Numeric/resource cap                                                       | Judgment-based gate                                                                                    | Consecutive-failure cap                                                                   | Ambiguity-specific primitive                                          |
| ----------------------- | -------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| Claude Agent SDK        | `max_turns`, `max_budget_usd` → `error_max_turns`/`error_max_budget_usd`   | `canUseTool` (indefinite wait), `PreToolUse`/hooks                                                     | Auto mode classifier: 3-in-a-row or 20 total blocks → falls back to prompting             | `AskUserQuestion` (not available to subagents)                        |
| Claude Messages API     | `pause_turn` at 10 server-tool iterations (not user-configurable)          | `refusal` (policy-based, non-retryable)                                                                | —                                                                                         | —                                                                     |
| Anthropic eng. guidance | "maximum number of iterations" named as one of two stop-condition families | "pause for human feedback at checkpoints or when encountering blockers"; ground-truth check every step | —                                                                                         | —                                                                     |
| LangGraph               | (framework-agnostic; caller sets its own loop limits)                      | `interrupt()`, conditional, indefinite wait via checkpointer                                           | —                                                                                         | Not named as distinct from other interrupt uses                       |
| OpenAI Agents SDK       | `max_turns` (default 10) → `MaxTurnsExceeded`                              | Guardrail tripwires (`InputGuardrailTripwireTriggered`/`OutputGuardrailTripwireTriggered`)             | —                                                                                         | `needs_approval` interruption is per-tool, not ambiguity-specific     |
| MCP elicitation         | —                                                                          | Three-way accept/decline/cancel response contract                                                      | —                                                                                         | Nested request-for-input inside one tool call (not a whole-loop halt) |
| AutoGPT (classic)       | `cycle_budget`/`cycles_remaining`, `math.inf` if unset                     | Per-command approval via permission manager                                                            | **3 consecutive parse failures → `AgentTerminated`**                                      | —                                                                     |
| AutoGen/AG2             | `max_consecutive_auto_reply`                                               | `is_termination_msg` (caller-supplied predicate)                                                       | Folded into `max_consecutive_auto_reply` (not failure-specific — counts all auto-replies) | —                                                                     |

The pattern that recurs in every single source: **a hard numeric ceiling (turns, budget,
iterations, cycles) and a separate judgment-based gate (hook/callback/guardrail/interrupt)
are always two different mechanisms, never one.** No source found collapses them — the
judgment gate is never "just a smaller number," and the numeric cap never claims to detect
bad reasoning, only to bound its cost. This maps directly onto the spec's own two mechanism
families: hard caps belong to `max_turns`/budget-style controls the orchestrator doesn't
currently name at all (see §12), and the five draft bullets are all judgment gates.

A second recurring pattern: **the default posture for a human-approval wait is indefinite,
not timed.** Claude Agent SDK's `canUseTool`, LangGraph's `interrupt()`, and OpenAI's
`needs_approval` interruption all document "waits until you resume it," none document a
built-in timeout-then-proceed. (The "30-minute timer, then escalate or cancel" idea surfaced
in early web search results traces to secondary commentary, not a primary source — no
framework here ships a default approval timeout.)

## 12. Comparing the five draft bullets against documented practice

> - A ticket's implementation needs a real architectural choice the spec/ticket doesn't settle
>   between valid alternatives.

**Corroborated, with a precise documented analogue.** This is exactly what
`AskUserQuestion` is for — Anthropic's own framing is "a task with multiple valid approaches"
(§2). The stronger, more specific finding is that this primitive is _unavailable to
subagents_ — so a spawned ticket-subagent cannot itself trigger this gate the way an
interactive session could; it can only surface the choice in its report for the orchestrator
(who does have the primitive) to act on. That's a real constraint the spec should be explicit
about, not just a nice-to-have detail: the orchestrator's review step is _the only place_
this bullet can actually fire, by construction of the SDK.

> - A `/fix` sub-invocation hits its own guardrail (root cause won't pin after two attempts, or
>   the fix demands a design decision).

**Corroborated as a category (bounded-retry-then-escalate), not as a specific number.**
Nothing in this research validates "two attempts" as a documented industry number — the
closest analogues use three (AutoGPT's consecutive-parse-failure cap, §9) or a
two-tier 3-then-20 scheme (Claude Code auto mode, §3). What _is_ strongly corroborated is the
shape: bound a specific, narrow retry loop and escalate on exhaustion rather than letting it
run unbounded — every source in §11's "consecutive-failure cap" column does this. The number
2 is not wrong, just not independently confirmed by anything found here; it sits at the
tight end of the observed range (2–3).

> - The orchestrator's review finds a requirement that's ambiguous, not just unmet.

**Corroborated as a category, weakly specified as a mechanism.** OpenAI's guardrail
tripwires (§7) are the closest structural precedent — a non-turn-count check that can veto
continuation independent of any retry counter — but OpenAI's guardrails check
input/output content against a rule, not "is this requirement's meaning settled." No source
in this research defines _how_ an agent should detect "ambiguous" as distinct from "wrong" or
"incomplete"; every framework instead pushes that judgment into caller-supplied code
(AutoGen's `is_termination_msg`, OpenAI's guardrail function body) exactly as the spec pushes
it into the orchestrator's own reasoning. This bullet is sound in spirit but is not a place
where a framework gives you the detection logic for free — the orchestrator has to actually
make that call itself, unassisted.

> - A ticket's acceptance criteria can't be satisfied as written (needs a ticket edit).

**No direct precedent found.** None of the frameworks researched have a "the work order
itself is unfulfillable, and only a human can edit the work order" concept — ticket/spec
editing sits outside every agent loop examined; it's specific to this repo's issue-tracker
model (`.seed/` ticket files as the unit of work) rather than a documented general agent-loop
pattern. This bullet is not contradicted by anything found, just not something to expect
external corroboration for — it's domain-specific to how this repo scopes work, not a
generic "agent loop" concern the surveyed sources would have occasion to address.

> - Two consecutive review failures on the same ticket.

**Directly corroborated as a pattern; the specific threshold sits at the strict end of
precedent.** This is structurally identical to AutoGPT's `consecutive_failures >= 3` →
`AgentTerminated` (§9) and to the "resets on any success, escalates on N in a row" shape of
Claude Code auto mode's classifier fallback (§3, 3-in-a-row). Both real systems found use 3,
not 2, as their consecutive-failure threshold. That doesn't make 2 wrong — a review failure
(a whole ticket's implementation rejected) is a far more expensive unit of retry than a single
parsing hiccup or one blocked tool call, so a tighter cap is defensible — but it's worth the
design being aware that 2 is stricter than what the closest documented precedents chose, in
case that was assumed to be an industry-standard number rather than a deliberate choice for a
more expensive retry unit.

### What documented practice suggests is missing from the current five

The two clearest gaps, both because every single source in §11 treats them as load-bearing
and the current five bullets don't mention them:

1. **No numeric ceiling on the orchestrator loop itself.** Every framework surveyed pairs its
   judgment gates with a hard cap — total turns, total budget, total cycles, or (AutoGPT)
   both a per-task cycle budget and a session-wide block counter. The spec's stop-gate list is
   entirely judgment-based; there's no "N tickets in, or $X spent, halt regardless of whether
   any individual ticket looks fine" backstop of the kind every other system in this research
   ships by default. This is squarely a fact this research surfaces, not a recommendation —
   whether the orchestrator needs one is the design's call, but no precedent researched here
   runs an unbounded judgment-gated-only loop.
2. **No irreversible/high-blast-radius-action gate independent of ticket review.** LangGraph's
   documented interrupt use cases (§6) and Claude Code auto mode's blocked-by-default list
   (§3) both single out irreversible or high-blast-radius actions (force pushes, production
   deploys, destructive deletes, credential writes) as their own trigger category, separate
   from "did the work meet spec." The spec's five bullets are all about ticket-review
   correctness; none is keyed to the _kind_ of action a subagent is about to take mid-ticket.
   Whether that gap matters depends on what the tickets in practice ask subagents to do — but
   it's a category every other source treats as independent from spec-compliance review, and
   naming it as an explicit non-goal (or folding it under an existing bullet) would make the
   omission a decision rather than a blind spot.
