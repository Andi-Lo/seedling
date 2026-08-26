---
Title: Secret-guardrails for a committed memory log
Status: resolved
Blocked by: none
---

Type: research

## Question

How do we prevent credentials, API tokens, secrets, and business-internal data
from ever being written into a JSONL memory log that is **committed and pushed to
a remote** (so a leak has maximum blast radius)?

Research and recommend, with citations:

- **Detection techniques** — regex/pattern denylists (AWS keys, JWTs, private-key
  blocks, `.env`-style `KEY=value`), Shannon-entropy scanning, and existing
  scanners (gitleaks, trufflehog, detect-secrets, git-secrets). What each catches
  and misses.
- **Enforcement points** — pre-write validation inside the skill, a git
  pre-commit hook, a `.seed/scripts` validator on the model of
  `seed-validate-issues`, and/or CI. Which layer(s) fit a committed append-only
  file.
- **Action on a hit** — block vs. redact vs. quarantine, plus false-positive
  handling so the guardrail doesn't make the log unusable.
- **The leak-remediation path** — entries are immutable-by-design, but deletion
  must be allowed to purge a leaked secret. Note that a committed+pushed secret
  is already compromised and must be **rotated**, not merely deleted.

Deliverable: a cited recommendation for a layered guardrail approach appropriate
to a committed append-only JSONL file, and an honest read on what
"business-internals" can realistically be caught automatically vs. what needs
human judgment. Feeds the write-path decision (#06).

## Answer

Full findings, every claim cited to a primary source:
[research/01-secret-guardrails.md](../research/01-secret-guardrails.md).

**Recommendation — a layered net, not a guarantee (every scanner's own README
disclaims completeness):**

- **Scope automation to secrets/tokens, not business-internals.** Fixed-shape
  credentials (AWS `AKIA…`, GitHub/Slack/Stripe prefixes, JWTs, PEM
  `-----BEGIN … PRIVATE KEY-----` blocks, `KEY=value` to suspicious names) are
  reliably auto-detectable; "business-internal" content (customer names, roadmap,
  internal URLs) is sensitive by _meaning_, not form, and cannot be pattern- or
  entropy-matched — it needs human judgment and the log's commit-time reviewability.
- **Detect** with regex denylists for the fixed shapes plus _narrowed_ Shannon
  entropy (measured inside a capture group, gitleaks-style; detect-secrets defaults
  4.5 base64 / 3.0 hex). Prefer reusing gitleaks or detect-secrets over
  hand-rolling. trufflehog's live-verification kills false positives but needs
  network egress and only covers callable services.
- **Enforce in depth**, because the file is committed _and pushed_ so every local
  layer is skippable: skill pre-write check (early stop) → an in-repo
  `seed-validate-memory.mjs` on the existing `Stop`/commit rail modelled on
  `seed-validate-issues.mjs`, scanning only newly-appended lines (authoritative
  local gate) → CI scan / GitHub push-protection as the unskippable backstop.
- **Action = block new entries** (nothing is lost pre-commit); offer redaction only
  as an author-assist, never a silent mutation; ship a false-positive escape hatch
  (inline allow-pragma + a small allowlist file) so the log stays usable.
- **Remediation = rotate first, delete second.** Permit deletion as the one
  exception to append-only, but a committed+pushed secret is already compromised:
  GitHub's own guidance is to revoke/rotate the credential first, with history
  deletion as cleanup. Record the incident as its own (secret-free) memory entry.
