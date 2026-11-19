# Diagnosing Bugs

A discipline for hard bugs. Skip a phase only with an explicit justification.

Read `CONTEXT.md` (if it exists) for the relevant modules, and check the ADRs in the area you touch.

## Redact

Write `<REDACTED>` in place of every secret in the commands, outputs and artifacts you show. Build loops against env vars, so the credential stays in the environment. From captured artifacts, quote only the lines that carry the signal. If the redacted output cannot diagnose the bug, say so and ask the user.

## Phase 1 — Build a feedback loop

This phase is the skill: a tight pass/fail signal that goes red on _this_ bug finds the cause; without one, reading code will not. Spend disproportionate effort here, and refuse to give up.

### Ways to construct one — try them in roughly this order

1. **Failing test** at whatever seam reaches the bug — unit, integration, e2e.
2. **Curl / HTTP script** against a running dev server.
3. **CLI invocation** with a fixture input, diffing stdout against a known-good snapshot.
4. **Headless browser script** (Playwright / Puppeteer) asserting on DOM, console or network.
5. **Replay a captured trace**: save a real request, payload or event log to disk and replay it through the code path in isolation.
6. **Throwaway harness**: a minimal subset of the system (one service, mocked deps) that reaches the bug with one function call.
7. **Property / fuzz loop** for "sometimes wrong output": run 1000 random inputs.
8. **Bisection harness**: when the bug appeared between two known states (commit, dataset, version), automate "boot at state X, check" so `git bisect run` drives it.
9. **Differential loop**: run one input through old vs new version (or two configs) and diff the outputs.
10. **HITL bash script**, last resort: when a human must click, drive _them_ with the [HITL loop template](#hitl-loop-template).

### Tighten the loop

Make it faster (cache setup, skip unrelated init, narrow the test scope), sharper (assert on the specific symptom, not "didn't crash") and deterministic (pin time, seed RNG, isolate the filesystem, freeze the network).

### Non-deterministic bugs

Raise the reproduction rate rather than chasing a clean repro: loop the trigger 100×, parallelise, add stress, narrow timing windows, inject sleeps. Keep raising it until the bug is debuggable; 50% is, 1% is not.

### When you genuinely cannot build a loop

Stop, say so, and list what you tried. Ask the user for (a) access to an environment that reproduces it, (b) a redacted captured artifact (HAR file, log dump, core dump, timestamped screen recording), or (c) permission to add temporary production instrumentation. Do **not** hypothesise without a loop.

### Completion criterion — a tight loop that goes red

Phase 1 is done when you can name **one command** — a script path, a test invocation, a curl — that you have **already run at least once** (show the redacted invocation and output), and that is:

- [ ] **Red-capable** — it drives the actual bug code path and asserts the **user's exact symptom**, so it goes red on this bug and green once fixed. "Runs without erroring" does not count.
- [ ] **Deterministic** — same verdict every run (flaky bugs: a pinned, high reproduction rate).
- [ ] **Fast** — seconds, not minutes. A 30-second flaky loop is not tight; aim for a deterministic loop of a few seconds.
- [ ] **Agent-runnable** — runs unattended; a human in the loop only via the [HITL loop template](#hitl-loop-template).

No red-capable command, no Phase 2. If you catch yourself reading code to build a theory before it exists, stop.

## Phase 2 — Reproduce + minimise

Run the loop and watch it go red. Confirm:

- [ ] It produces the failure the **user** described, not a nearby one.
- [ ] It reproduces across runs (non-deterministic bugs: at a debuggable rate).
- [ ] You captured the exact symptom (error message, wrong output, slow timing) to verify the fix against.

### Minimise

Shrink the repro to the **smallest scenario that still goes red**: cut inputs, callers, config, data and steps **one at a time**, re-running the loop after each cut. Done when removing any remaining element makes the loop go green. Do not proceed until you have reproduced **and** minimised.

## Phase 3 — Hypothesise

Generate **3–5 ranked hypotheses** before testing any. Each must be **falsifiable**:

> Format: "If <X> is the cause, then <changing Y> will make the bug disappear / <changing Z> will make it worse."

Discard or sharpen a hypothesis whose prediction you cannot state.

**Show the ranked list to the user before testing**; they may re-rank it or rule some out. Proceed with your ranking if the user is AFK.

## Phase 4 — Instrument

Map each probe to one Phase 3 prediction. **Change one variable at a time.**

Tool preference:

1. **Debugger / REPL inspection** if the env supports it.
2. **Targeted logs** at the boundaries that distinguish hypotheses.
3. Never "log everything and grep".

**Tag every debug log** with a unique prefix, e.g. `[DEBUG-a4f2]`, so one grep finds them all at cleanup.

**Perf branch.** For performance regressions, skip logs: establish a baseline measurement (timing harness, `performance.now()`, profiler, query plan), then bisect. Measure first, fix second.

## Phase 5 — Fix + regression test

Write the regression test **before the fix**, at a **correct seam**: one where the test exercises the **real bug pattern** as it occurs at the call site. A seam too shallow to replicate the triggering chain (a single-caller test for a multi-caller bug) gives false confidence.

**If no correct seam exists, that is the finding.** Note it and carry it into Phase 6, and still apply the fix and re-run the Phase 1 loop against the original scenario.

If a correct seam exists:

1. Turn the minimised repro into a failing test at that seam.
2. Watch it fail.
3. Apply the fix.
4. Watch it pass.
5. Re-run the Phase 1 feedback loop against the original (un-minimised) scenario.

## Phase 6 — Cleanup + post-mortem

Required before declaring done:

- [ ] Original repro no longer reproduces (re-run the Phase 1 loop)
- [ ] Regression test passes (or absence of seam is documented)
- [ ] All `[DEBUG-...]` instrumentation removed (`grep` the prefix)
- [ ] Throwaway prototypes deleted (or moved to a clearly-marked debug location)
- [ ] The hypothesis that turned out correct is stated in the commit / PR message

**Then ask: what would have prevented this bug?** If the answer involves architectural change (no good test seam, tangled callers, hidden coupling), hand off to the `/seed architecture` skill with the specifics, after the fix is in.

## HITL loop template

```bash
#!/usr/bin/env bash
# Human-in-the-loop reproduction loop.
# Copy this file, edit the steps below, and run it.
# The agent runs the script; the user follows prompts in their terminal.
#
# Usage:
#   bash hitl-loop.sh
#
# Two helpers:
#   step "<instruction>"          → show instruction, wait for Enter
#   capture VAR "<question>"      → show question, read response into VAR
#
# At the end, captured values are printed as KEY=VALUE for the agent to parse.
#
# `capture` prints its value back to the terminal, where the agent reads it — so
# capture observations, and leave signing in to the user as a `step`.

set -euo pipefail

step() {
  printf '\n>>> %s\n' "$1"
  read -r -p "    [Enter when done] " _
}

capture() {
  local var="$1" question="$2" answer
  printf '\n>>> %s\n' "$question"
  read -r -p "    > " answer
  printf -v "$var" '%s' "$answer"
}

# --- edit below ---------------------------------------------------------

step "Open the app at http://localhost:3000 and sign in."

capture ERRORED "Click the 'Export' button. Did it throw an error? (y/n)"

capture ERROR_MSG "Paste the error message (or 'none'):"

# --- edit above ---------------------------------------------------------

printf '\n--- Captured ---\n'
printf 'ERRORED=%s\n' "$ERRORED"
printf 'ERROR_MSG=%s\n' "$ERROR_MSG"
```
