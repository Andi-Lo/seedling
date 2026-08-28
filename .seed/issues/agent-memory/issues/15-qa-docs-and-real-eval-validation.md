---
Title: QA docs and real-eval validation
Status: ready-for-agent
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

- [ ] README `## Features` gains an "Opt-in agent memory" bullet in the established style,
      linking `docs/agents/memory.md` and stating the feature ships `inactive` — a consumer must
      run `seed:memory-state -- active` themselves
- [ ] `docs/WORKFLOW.md` mentions memory at its two touch points: the `seed:start` section notes
      the digest that prints when memory is active, and the findings/close area notes the
      `/remember` nudge — one sentence each, linking `docs/agents/memory.md`
- [ ] `docs/WORKFLOW.md`'s "When to reach for what" table gains a `/remember` row (learned
      something the next session shouldn't re-pay for)
- [ ] `docs/agents/issue-tracker.md`'s start/close ritual section notes the optional `memory:`
      block in `seed:start`'s output, pointing at `docs/agents/memory.md`

Real-eval validation (run from a scratch state; leave the repo with memory `inactive` and no log,
recording results in the closing commit body or a closure note):

- [ ] Guardrail eval: `seed:remember` blocks each of the four detector families with realistic
      fakes (an `AKIA…` key, a PEM block, a JWT, a 32+-char high-entropy token) and accepts the
      same entries with the allow-pragma; a git SHA and a UUID in `content` pass without a pragma
- [ ] Digest eval: with several entries across two features plus a `supersede` chain and a
      `tombstone`, `seed:start` on a ticket shows only that feature's live, corrected entries,
      newest-first; a feature-less entry appears in no digest
- [ ] Lifecycle eval: the full cycle `inactive → active → paused → local → active(--override) →
  inactive` on the real tree moves `state.json`, `.gitignore`, and git tracking together at
      every step, with `paused` refusing appends and `local → active` refusing without the flag
- [ ] Stop-gate eval: a hand-appended malformed line and a hand-appended secret-shaped line each
      fail `seed:validate-memory`; the same lines committed beforehand don't retro-fail it

## Blocked by

- 10 — State toggle and storage bootstrap
- 11 — Schema validation and secret guardrail wired into the Stop gate
- 12 — The remember write path
- 13 — Digest read path wired into seed:start
- 14 — Write-seam nudges in implement and fix
