# Secret-guardrails for a committed memory log — findings

Research feeding ticket `01-secret-guardrails-for-a-committed-memory-log.md`. The
artefact under guard is an **append-only JSONL event log committed under `.seed/`
and pushed to a git remote**, so a leaked secret has maximum blast radius: it is
distributed to every clone and cached by the forge. Every claim below is cited to
a primary source (official docs, tool READMEs/source, or an RFC).

## 1. Detection techniques

### 1a. Regex / pattern denylists

Structured, fixed-shape secrets are the reliable win for regex. The high-value
patterns and their authoritative shapes:

- **AWS access key IDs** — begin with a fixed 4-char entity prefix then 16
  base32 chars. `git-secrets --register-aws` ships the canonical regex
  `(A3T[A-Z0-9]|AKIA|AGPA|AIDA|AROA|AIPA|ANPA|ANVA|ASIA)[A-Z0-9]{16}`
  ([awslabs/git-secrets README](https://github.com/awslabs/git-secrets)).
- **JWTs** — "A JWT is represented as a sequence of URL-safe parts separated by
  period ('.') characters. Each part contains a base64url-encoded value"
  ([RFC 7519 §3](https://datatracker.ietf.org/doc/html/rfc7519)). So three
  base64url segments joined by `.`, the first usually decoding to JSON beginning
  `{"alg":`. A regex like `eyJ[A-Za-z0-9_-]+\.eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+`
  keys off the base64url of `{"` = `eyJ`.
- **PEM private-key blocks** — RFC 7468 fixes the encapsulation boundary as
  exactly five hyphens, one space, an uppercase label:
  `-----BEGIN PRIVATE KEY-----` / `-----END PRIVATE KEY-----`, with
  `ENCRYPTED PRIVATE KEY`, and the legacy `RSA PRIVATE KEY` / `EC PRIVATE KEY`
  variants ([RFC 7468](https://datatracker.ietf.org/doc/html/rfc7468)). detect-secrets
  ships this as its `PrivateKeyDetector`
  ([Yelp/detect-secrets README](https://github.com/Yelp/detect-secrets)).
- **`.env`-style `KEY=value`** — best caught by _keyword_ detection rather than
  value-shape: match assignment to a suspicious variable name. detect-secrets'
  `KeywordDetector` "searches for variable names commonly associated with
  hardcoded secrets, ignoring actual secret values"
  ([Yelp/detect-secrets README](https://github.com/Yelp/detect-secrets)).

**What regex catches:** well-formed, prefix-bearing provider tokens (AWS, GitHub
`ghp_`, Slack `xox…`, Stripe `sk_live_`, JWTs, PEM blocks). These are the bulk of
accidental leaks and are cheap to match.

**What regex misses:** anything without a fixed shape — a bare database password,
a bearer token with no prefix, a hostname, a customer name. git-secrets states its
own AWS patterns "are **not** guaranteed to catch them **all**. `git-secrets`
should be used as an extra means of insurance"
([awslabs/git-secrets README](https://github.com/awslabs/git-secrets)). Regex is
also blind to multi-line secrets when scanning line-by-line (detect-secrets
"cannot prevent multi-line secrets",
[Yelp/detect-secrets README](https://github.com/Yelp/detect-secrets)).

### 1b. Shannon-entropy scanning

Entropy scanning flags "secret-looking" high-randomness strings that no denylist
enumerates. detect-secrets ships `Base64HighEntropyString` and
`HexHighEntropyString` detectors, tunable via entropy limits (default **4.5** for
base64, **3.0** for hex)
([Yelp/detect-secrets README](https://github.com/Yelp/detect-secrets)). gitleaks
scores candidate matches with Shannon entropy: a rule sets a `secretGroup` (the
regex capture group to measure) and a minimum `entropy` threshold (e.g. 3.5) the
extracted group must exceed to be reported
([gitleaks README](https://github.com/gitleaks/gitleaks)).

**Catches:** random tokens with no recognisable prefix — the long tail regex can't
enumerate. **Misses / costs:** it is a heuristic, not a classifier. Low-entropy
secrets (a dictionary-word password) slip through; high-entropy non-secrets
(hashes, UUIDs, base64 blobs, minified data) generate false positives. It is best
used _narrowed_ — gitleaks applies entropy only inside a regex capture group, not
across free text, precisely to keep the false-positive rate usable.

### 1c. The real tools (primary comparison)

| Tool                      | Detection                                           | Verification                                                      | Rule format                                                                                                                                            | Runs as                                                              |
| ------------------------- | --------------------------------------------------- | ----------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------- |
| **gitleaks**              | regex + Shannon entropy                             | no                                                                | TOML rules (`id`, `regex`, `secretGroup`, `entropy`, `path`, `keywords`, `tags`); allowlists via `[[rules.allowlists]]`, `[[allowlists]]`, `stopwords` | pre-commit hook, CI; `git` mode (`git log -p`), `dir` mode, `stdin`  |
| **trufflehog**            | 800+ service detectors, optional `--filter-entropy` | **yes — live API verification** (verified / unverified / unknown) | built-in detectors + custom                                                                                                                            | CLI (git, filesystem, S3, Docker), GitHub Action, pre-commit hook    |
| **detect-secrets** (Yelp) | 27+ plugins: regex + entropy + keyword              | optional per-plugin network verify                                | Python plugins; `.secrets.baseline` JSON; inline `# pragma: allowlist secret`                                                                          | pre-commit hook (`detect-secrets-hook --baseline`); `audit` workflow |
| **git-secrets** (awslabs) | egrep regex only, **no entropy**                    | no                                                                | `git config` keys `secrets.patterns` / `secrets.allowed` / `secrets.providers`; `--register-aws`                                                       | git hooks only (`pre-commit`, `commit-msg`, `prepare-commit-msg`)    |

Sources: [gitleaks README](https://github.com/gitleaks/gitleaks),
[trufflehog README](https://github.com/trufflesecurity/trufflehog),
[detect-secrets README](https://github.com/Yelp/detect-secrets),
[git-secrets README](https://github.com/awslabs/git-secrets).

Key distinctions relevant to our decision:

- **trufflehog** is unique in _verifying_ a candidate against the live API before
  reporting it — "Credential confirmed as valid and active by API testing"
  ([trufflehog README](https://github.com/trufflesecurity/trufflehog)). This
  crushes false positives but requires network egress and only helps for services
  it can call; it cannot verify a bare business secret.
- **detect-secrets** is explicitly built to _prevent new secrets_, not audit old
  ones, and "is not meant to be a sure-fire solution"
  ([detect-secrets README](https://github.com/Yelp/detect-secrets)). Its baseline
  model fits a fresh file (empty baseline) well.
- **git-secrets** is the simplest (regex + git hooks, no entropy, no baseline) and
  its author frames it as "an extra means of insurance," not a guarantee.
- **gitleaks** is regex + entropy with the richest allowlist model, but its author
  states it is "feature complete… I'm not merging new features"
  ([gitleaks README](https://github.com/gitleaks/gitleaks)) — stable, not evolving.

No scanner claims completeness. Every one of the four READMEs above states or
implies it is a safety net, not a proof. This is the single most important fact
for the design: **detection reduces probability; it does not guarantee absence.**

## 2. Enforcement points

Where a check can run, worst-to-best for a committed append-only file:

1. **Pre-write validation inside the skill (the write path).** The skill that
   appends a JSONL line runs the denylist + entropy check on the candidate line
   _before_ it is written. This is the only layer that can stop a secret from ever
   touching disk, and the cheapest to reason about because the input is one line,
   not a diff. It is also the only layer the agent fully controls at authoring
   time. Weakness: it lives in the same trust boundary as the thing that might
   write the secret, so it must be backed by an independent gate.
2. **Git pre-commit hook.** Both the pre-commit framework
   ([pre-commit.com](https://pre-commit.com/)) and git-secrets install a hook that
   runs on _staged contents_ at commit time
   ([git-secrets README](https://github.com/awslabs/git-secrets)). This catches a
   secret that bypassed the skill (manual edit, another tool). Weakness: hooks are
   local, opt-in, and skippable (`SKIP=gitleaks`,
   [gitleaks README](https://github.com/gitleaks/gitleaks); `git commit
--no-verify`) — never load-bearing on its own.
3. **A repo validator script, on the model of
   `.seed/scripts/seed-validate-issues.mjs`.** That script globs the tracked files
   (`.seed/issues/*/issues/*.md`), runs a pure validation function per file, prints
   `file: error`, and sets a non-zero exit code
   (`/Users/LRA1IMB/workspace/seedling/.claude/worktrees/wayfinder-memory-skill-86644e/.seed/scripts/seed-validate-issues.mjs`).
   It is already wired into this repo's `Stop` gate (see `CLAUDE.md` → "Code
   quality gates"). A parallel `seed-validate-memory.mjs` that scans the JSONL log
   for secret patterns and fails the turn is the natural fit: it is deterministic,
   in-repo, reviewable, and runs on the same enforcement rail the repo already
   trusts. Because the log is **append-only**, the validator only needs to scan
   _newly appended_ lines (diff against `HEAD`), keeping it fast as the log grows.
4. **CI (server-side).** The one gate that cannot be skipped locally. trufflehog,
   gitleaks, and detect-secrets all ship CI / GitHub Action modes
   (sources above). For a _pushed_ file this is the backstop that catches whatever
   slipped the three local layers. GitHub's **push protection** goes further: it
   "blocks the push and provide[s] a detailed message explaining the reason" when a
   supported secret is detected
   ([GitHub push protection docs](https://docs.github.com/en/code-security/secret-scanning/introduction/about-push-protection)) —
   though write-access contributors can bypass it with a stated reason.

**Recommendation on layering:** because the file is committed _and pushed_, no
single local layer is sufficient — all are skippable. Adopt defence-in-depth:
(1) skill pre-write check for UX and early stop, (3) an in-repo
`seed-validate-memory` validator on the existing `Stop`/pre-commit rail as the
authoritative local gate, and (4) a server-side CI scan (or GitHub push
protection) as the unskippable backstop. Layer (2) is redundant with (3) if the
validator is also wired as a pre-commit hook; pick one rail to avoid two configs.

## 3. Action on a hit

- **Block (default).** For a _newly appended_ line the safe action is to refuse
  the write / fail the commit / fail the turn. This matches every tool's default
  posture and push protection's block-the-push behaviour
  ([push protection docs](https://docs.github.com/en/code-security/secret-scanning/introduction/about-push-protection)).
  Blocking is correct here because the entry has not yet been committed — nothing
  is lost by refusing it, and the agent can rewrite the memory entry without the
  secret.
- **Redact.** Automatically stripping the matched span and writing the rest is
  tempting but risky: a partial redaction can still leak (secret split across the
  boundary, or the surrounding context reveals it), and it silently mutates what
  the agent tried to record. Prefer redaction only as an _assist_ — show the agent
  the redacted candidate and let it re-author — not as a silent auto-fix.
- **Quarantine** (write to an untracked/gitignored side file) suits a _scanner
  sweeping existing history_, not a pre-write gate on a single new line. For our
  write path, block is simpler and safer than quarantine.
- **False-positive handling is mandatory**, or the guardrail makes the log
  unusable. Every tool ships an escape hatch, and we should mirror one:
  - inline allow: gitleaks `gitleaks:allow` comment; detect-secrets
    `# pragma: allowlist secret`
    ([gitleaks](https://github.com/gitleaks/gitleaks),
    [detect-secrets](https://github.com/Yelp/detect-secrets)).
  - fingerprint ignore-list: gitleaks `.gitleaksignore`
    ([gitleaks README](https://github.com/gitleaks/gitleaks)).
  - baseline of known-accepted findings: detect-secrets `.secrets.baseline` +
    `detect-secrets audit`
    ([detect-secrets README](https://github.com/Yelp/detect-secrets)).
  - allow-patterns: git-secrets `secrets.allowed`; gitleaks `stopwords`
    (filter placeholder terms like "client"/"endpoint" out of the matched secret)
    ([git-secrets](https://github.com/awslabs/git-secrets),
    [gitleaks](https://github.com/gitleaks/gitleaks)).
    For a JSONL memory log the cleanest analogue is a small **allowlist file** of
    accepted fingerprints/patterns plus narrowed entropy (measure only inside a
    capture group, as gitleaks does) to keep the base rate of false hits low.

## 4. Leak-remediation path

The entries are immutable _by convention_ (append-only), but the guardrail must
grant one exception: **deletion to purge a leaked secret**. Two facts govern this:

1. **A committed + pushed secret is already compromised. Rotate it; do not merely
   delete it.** GitHub is explicit: "if the sensitive data you need to remove is a
   secret (e.g. password/token/credential), as is often the case, then as a first
   step you need to **revoke and/or rotate that secret**… Once the secret is
   revoked or rotated, it can no longer be used for access, and that may be
   sufficient to solve your problem"
   ([GitHub — removing sensitive data](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/removing-sensitive-data-from-a-repository)).
   The secret-scanning docs repeat it: "rotate the affected credential immediately
   to prevent unauthorized access"
   ([GitHub — about secret scanning](https://docs.github.com/en/code-security/secret-scanning/introduction/about-secret-scanning)).
   GitHub Support "will only assist in the removal of sensitive data in cases where
   we determine that the risk can't be mitigated by rotating affected credentials"
   ([removing sensitive data](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/removing-sensitive-data-from-a-repository)) —
   i.e. rotation is the primary control, history rewriting is secondary.
2. **Deletion alone does not un-leak.** Because the log is pushed, the value is in
   every clone and in forge caches; rewriting history does not retract it from
   copies already pulled. Treat deletion-from-log as _hygiene after rotation_, not
   as the remediation itself.

So the remediation procedure the design should encode:
**(a) rotate/revoke the leaked credential first; (b) delete the offending entry
(and, if warranted, scrub history) as cleanup; (c) record the incident** — itself
a memory entry, minus the secret.

## 5. Honest read: business-internals vs. what needs human judgment

**Auto-detectable** (high confidence, structured): provider tokens with fixed
prefixes/shapes (AWS, GitHub, Slack, Stripe, JWTs), PEM private-key blocks,
`KEY=value` assignments to suspicious variable names, and high-entropy random
strings. These are exactly what the four scanners target — and even here every
README disclaims completeness (§1c).

**Not reliably auto-detectable** — needs human judgment:

- **Bare / unstructured secrets**: a plain database password, an internal hostname,
  a non-prefixed bearer token. No shape to match; entropy only helps if the value
  is random, and detect-secrets itself warns it "cannot prevent… default passwords
  that don't trigger keyword detection"
  ([detect-secrets README](https://github.com/Yelp/detect-secrets)).
- **"Business-internal" content**: customer names, unreleased roadmap, internal
  URLs, contract terms, headcount, an embarrassing anecdote about a colleague.
  None of it is high-entropy or pattern-bearing; it is _sensitive by meaning, not
  by form._ No regex or entropy check can classify it, and trufflehog's
  verification is useless (there is no API to test it against). This is a
  **content-policy and human-review problem, not a scanner problem.**

Practical honest stance for the design: automated guardrails should be scoped to
**credentials and secret-shaped tokens**, where they are genuinely effective, and
sold as a _net, not a guarantee._ Protecting business-internals rests on
(a) the agent's write-time discretion about what belongs in a shared, pushed log,
and (b) the fact that the log is human-reviewable at commit time. Do not claim the
tooling prevents business-internal leakage; claim it prevents the well-shaped
credential leakage and _reminds_ the author to weigh the rest.

## Recommendation (summary)

1. **Scope automation to secrets/tokens**, not business-internals — be honest that
   the latter is human judgment.
2. **Detect with regex denylists for the fixed-shape tokens + narrowed Shannon
   entropy** (measured inside capture groups, gitleaks-style) for the random tail.
   Reuse an existing engine (gitleaks or detect-secrets) rather than hand-rolling,
   given all four disclaim completeness anyway.
3. **Enforce in depth**: skill pre-write check (early stop) → in-repo
   `seed-validate-memory.mjs` on the existing `Stop`/commit rail (authoritative
   local gate, scanning only newly-appended lines) → CI / push-protection backstop
   (unskippable, because the file is pushed).
4. **Action = block new entries** (nothing is lost pre-commit); offer redaction
   only as an author-assist; ship a false-positive escape hatch (inline
   allow-pragma + a small allowlist file) so the log stays usable.
5. **Remediation = rotate first, delete second.** Permit deletion as the one
   exception to append-only, but treat a pushed secret as compromised and require
   rotation — per GitHub's explicit guidance — with the deletion as cleanup and an
   incident entry as the record.
