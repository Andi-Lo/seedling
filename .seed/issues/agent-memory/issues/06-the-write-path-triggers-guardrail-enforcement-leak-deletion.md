---
Title: The write path — triggers, guardrail enforcement, leak-deletion
Status: resolved
Blocked by: 01, 03
---

Type: grilling

## Question

How does an entry get into the log, and how is a secret stopped before it lands?

Consuming #01 (guardrails) and #03 (what to capture), decide:

- **Write triggers** — explicit (a `/remember`-style action the agent invokes),
  automatic at seams (`seed:close`, `/fix`, on a finding), or both (Q7 was left
  in fog during charting). Who or what judges an entry worth keeping.
- **Guardrail enforcement** — where the secret check sits in the write path
  (pre-write in the skill, a hook, a validator) and what it does on a hit
  (block/redact/warn), per #01.
- **Leak-remediation deletion** — the sanctioned break in immutability: how a
  committed secret is purged from the log, plus the standing reminder that it
  must also be **rotated**, not just deleted.

Note: writes must be **suppressed when the feature state (#09) is `paused` or
`inactive`**, and the guardrail must still run in `local` state. The write path
checks state before appending.

Blocked until #01 and #03 land. Feeds pipeline integration (#08).

## Answer

Resolved by grilling. Most of this ticket is **inherited** from #01 and #03; two
forks were genuinely open (triggers, leak-deletion mechanic) and a third question
(skill surface) surfaced and was routed to #08.

### Inherited (confirmed, not re-decided)

- **Guardrail enforcement** — per #01: a layered net (skill pre-write check →
  `seed-validate-memory.mjs` on the Stop/commit rail, scanning only newly-appended
  lines → CI/push-protection). **Action on a hit = block** the entry; redaction only
  as opt-in author-assist, never silent; false-positive escape hatch (inline
  allow-pragma + allowlist). Auto-detection scoped to fixed-shape secrets;
  business-internals rely on commit-time human review.
- **One validator rail** — #05 named that same `seed-validate-memory.mjs` as the
  per-line schema validator, so the secret scan and the schema check are a **single
  per-line rail**; #08 wires it.
- **Capture criteria** — #03's costly + non-derivable + actionable + recurring test
  judges "worth keeping."

### Write triggers — both, seam = nudge not auto-append

A **single write path**: the `/remember` skill. Invoked two ways:

1. **Ad hoc** — the agent invokes `/remember` when it judges (via the #03 test) a
   lesson worth keeping.
2. **Seam-prompted** — at the natural seams (`seed:close`, `/fix`, on-a-finding) the
   workflow _nudges_ ("is there a lesson here worth recording?"); the agent still
   applies the #03 test and writes via the same `/remember` path, or declines.

**No unattended auto-append.** #03's thesis is "store the corrected lesson, not the
episode, and gate hard" — auto-writing at seams floods the log with low-signal
episode dumps. One write path also means one guardrail chokepoint.

### Write-path ordering (at append time)

Resolve feature state (#09) → if `paused`/`inactive`, **suppress** (no write); else →
**guardrail scan** (secrets, per #01) → **schema-shape check** (#05) → **append** the
line. The guardrail still runs in `local` (an on-disk leak is still a leak).

### Leak-deletion — a documented break-glass runbook, not automation

#01 settled the principle (rotate-first, delete-second, deletion is the one
sanctioned break in append-only, record the incident); this ticket fixes the
mechanic:

1. **Rotate** the credential immediately — it is compromised the instant it was
   pushed, and no tool un-leaks pushed history. Rotation is the real fix.
2. **Delete** the offending line from `log.jsonl` in an ordinary commit — the single
   sanctioned break in append-only. Works under `union` merge (a delete on one
   branch simply drops the line; #04 confirms reconciliation).
3. **Record** a secret-free incident entry (#01).
4. **History rewrite** (git filter-repo / BFG) is the "true purge" cleanup step —
   called out as an **ops runbook item**, _not_ something the memory skill automates.

**A `tombstone` (#05) is explicitly NOT the leak mechanism** — it hides a wrong
_lesson_ from the digest but leaves the raw line in the committed file and pushed
history, so a plaintext secret would persist. The guardrail's job is to _prevent_ the
leak at write time; deletion is the rare break-glass.

### Skill surface — routed to #08 (not decided here)

Surfaced during resolution: with a `/remember` write skill, is there also an umbrella
`/memory` skill? **Recommendation (input to #08, which owns "Mechanism"):** no single
umbrella skill — keep focused surfaces per verb: `/remember` (write, this ticket);
read mostly _automatic_ per #07 (digest at `seed:start`, + optional lightweight
query); `seed:memory-consolidate` (condense, #07) and `seed:memory-state` (toggle,
#09) as scripts. Rationale: distinct triggers/audiences per verb (progressive
disclosure), and it matches the repo's existing `consolidate-memory` / `import-memory`
split rather than one mega-skill.

### Downstream consequences

- **#08** owns wiring the seam nudges (`seed:close` / `/fix` prompts), the
  single-rail validator, and locking the skill-surface architecture (recommendation
  above).
- **#04** — leak-deletion edits `log.jsonl` under `union` merge; delete-line
  reconciliation confirmed as a note for its mechanics.
- **#09** — the write path calls the state check first; #09 supplies that model.
