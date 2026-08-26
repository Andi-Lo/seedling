---
Title: The write path — triggers, guardrail enforcement, leak-deletion
Status: needs-triage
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
