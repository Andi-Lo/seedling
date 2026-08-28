---
Title: QA docs and real-eval validation
Status: done
Blocked by: 10,11,12,13,14
---

## What to build

Two halves, both "look at the shipped whole from outside" — which is why they share a ticket that
no single build ticket could carry.

**Docs**: the reference (`docs/agents/memory.md`) and the explainer shelf entry (ticket 16) exist;
what's missing is wiring the feature into the surfaces that don't know it exists. Everything below
is a pointer to `docs/agents/memory.md`, never a restatement — that page stays the single
reference, the same shape every other feature uses.

**Real-eval validation**: exercise the shipped feature end to end as a user would — not re-running
the unit suites, but the flows the tickets could only test in isolation: the guardrail against
realistic secret shapes, the digest across a multi-append run with control records, the state
lifecycle on a real working tree. Findings that turn out to be defects follow the findings rule
(fix here with this ticket's trailer only if this ticket introduced them — otherwise new ticket).

## Acceptance criteria

Docs:

- [x] README `## Features` gains an "Opt-in agent memory" bullet in the established style,
      linking `docs/agents/memory.md` and stating the feature ships `inactive` — a consumer must
      run `seed:memory-state -- active` themselves
- [x] `docs/WORKFLOW.md` mentions memory at its two touch points: the `seed:start` section notes
      the digest that prints when memory is active, and the findings/close area notes the
      `/remember` nudge — one sentence each, linking `docs/agents/memory.md`
- [x] `docs/WORKFLOW.md`'s "When to reach for what" table gains a `/remember` row (learned
      something the next session shouldn't re-pay for)
- [x] `docs/agents/issue-tracker.md`'s start/close ritual section notes the optional `memory:`
      block in `seed:start`'s output, pointing at `docs/agents/memory.md`
- [x] `docs/agents/memory.md` reviewed against `/clean-english` and `/writing-for-agents`, with
      every finding fixed in the page — it's an agent-consumed reference, so both bars apply to
      the whole document, not just the sections this ticket touches

Real-eval validation (run from a scratch state; leave the repo with memory `inactive` and no log,
recording results in the closing commit body or a closure note):

- [x] Guardrail eval: `seed:remember` blocks each of the four detector families with realistic
      fakes (an `AKIA…` key, a PEM block, a JWT, a 32+-char high-entropy token) and accepts the
      same entries with the allow-pragma; a git SHA and a UUID in `content` pass without a pragma
- [x] Digest eval: with several entries across two features plus a `supersede` chain and a
      `tombstone`, `seed:start` on a ticket shows only that feature's live, corrected entries,
      newest-first; a feature-less entry appears in no digest
- [x] Lifecycle eval: the full cycle `inactive → active → paused → local → active(--override) →
inactive` on the real tree moves `state.json`, `.gitignore`, and git tracking together at
      every step, with `paused` refusing appends and `local → active` refusing without the flag
- [x] Stop-gate eval: a hand-appended malformed line and a hand-appended secret-shaped line each
      fail `seed:validate-memory`; the same lines committed beforehand don't retro-fail it

## Blocked by

- 10 — State toggle and storage bootstrap
- 11 — Schema validation and secret guardrail wired into the Stop gate
- 12 — The remember write path
- 13 — Digest read path wired into seed:start
- 14 — Write-seam nudges in implement and fix

## Comments

Real-eval validation ran after implementation, in a throwaway worktree branch reset to `a7c3b14`
(the feature's tip), by a background agent. All four evals passed every sub-check; the throwaway
branch was discarded afterward.

- **Guardrail** (10/10): all four detector families blocked before disk with the detector named
  and the secret never echoed (AWS key, PEM block, JWT, 32-char high-entropy token); the same four
  entries accepted with the `memory-allow-secret` pragma; a 40-char git SHA and a UUID passed with
  no pragma.
- **Digest** (6/6): with a 10-line log across two features, a supersede chain A→B→C, a tombstone,
  and a feature-less entry — `seed:start` showed only the claimed feature's entries, only C (the
  chain's live end, keeping the original lesson type), no tombstoned entry, newest-first; the
  feature-less entry appeared in neither feature's digest; the other feature's digest showed only
  its own two entries.
- **Lifecycle**: full cycle `inactive → active → paused → local → active(--override) → inactive`
  moved `state.json`, the `.gitignore` entry, and git tracking together at every step; `paused`
  refused an append; `local → active` refused without `--override` and re-tracked with it;
  `inactive` left the log tracked and frozen.
- **Stop gate** (4/4): a hand-appended malformed line and a secret-shaped line each failed
  `seed:validate-memory` with the problem named and the secret not echoed; a clean log passed;
  lines already committed (including a secret-shaped one) did not retro-fail — the
  new-lines-since-HEAD baseline holds.

Observations recorded, none acted on in this ticket:

1. `seed-remember.mjs --file` rejects entry JSON carrying a UTF-8 BOM — PowerShell 5.1's
   `Out-File -Encoding utf8` emits one, so the most natural Windows path to the entry file trips
   a clear-but-avoidable error. A BOM strip before `JSON.parse` would be cheap hardening.
2. `feature` on a control record is refused with a clear message — matches the documented
   lesson-only rule; noted because a naive supersede attempt hits it first.
3. `inactive → active` does not start tracking a pre-existing never-committed log — consistent
   with the transition table (tracking changes only across the `local` boundary), and harmless:
   the Stop gate treats a never-committed log as all-new and validates every line.
