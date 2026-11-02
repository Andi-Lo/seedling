# /seed remember — the agent-memory write path

`.seed/memory/log.jsonl` is a per-project, append-only log of lessons a past session paid for, read back automatically (filtered to a ticket's `feature`) at `seed:start`. This skill is the log's **single write path** — see `.claude/skills/seed/docs/memory.md` for the schema and guardrail this wraps, and `.seed/issues/agent-memory/spec.md` for the full design. Ad hoc, by your own judgment; never unattended, and never in a loop that writes on every ticket regardless of whether anything worth keeping actually happened.

## 0 — Confirm the log is on

Read `.seed/memory/state.json`. Missing, unreadable, or `{"state": "inactive"}`/`{"state": "paused"}` all mean: stop here, tell the user briefly why (memory is off or frozen), and point at `seed.mjs memory-state active` (or `-- local`) if they want to turn it on. Don't spend effort assembling an entry that the backing script (step 4) is only going to refuse anyway — the state check is one small file read, do it first. `active` and `local` both proceed.

## 1 — Apply the capture-worthiness test

An entry earns its place only if **all four** hold (from wayfinder ticket `.seed/issues/agent-memory/issues/03-*.md`):

1. **Costly** — rediscovering this would cost real work, not a two-second lookup.
2. **Non-derivable** — not already sitting in `CONTEXT.md`, an ADR, a closure note, `git log`, or the code itself.
3. **Actionable** — you can name the concrete correction, not just describe the pain.
4. **Recurring** — a future agent working this repo could plausibly hit the same wall. Verified beats guessed: if you're not sure the fix actually worked, that's a reason to hold off, not to log a guess as fact.

If any of the four fails, don't write an entry — most things you learn in a session don't clear this bar, and that's the log staying high-signal by design, not a shortcoming.

**Route elsewhere first, when that's the real fit:**

- A durable, repo-wide fact (a term, an invariant, "we always do X") belongs in `CONTEXT.md`, not memory — use [domain-modeling](domain-modeling.md).
- A hard, hard-to-reverse decision with a real trade-off behind it belongs in an ADR, not memory.

Memory exists for the granular, session-scoped kind of learning that doesn't have a home anywhere else — a trap, a dead-end, an undocumented gotcha, a recipe that worked. If what you're holding is actually one of the two things above, write it there instead and skip the rest of this skill.

## 2 — Choose one record type

**Lesson types** (pick exactly one):

- `mistake` — did X, it failed because Y, do Z instead.
- `dead-end` — tried approach X, abandoned it because Y, so a future agent doesn't re-walk it.
- `gotcha` — a real, undocumented, costly repo constraint you tripped over.
- `recipe` — a verified, non-obvious working solution worth reusing as-is.

**Control types** — never edit a past line; the log is append-only, so a correction is always a new line:

- `supersede` — an earlier lesson was wrong, incomplete, or has since been fixed; this entry's `content` explains the corrected version and `supersedes` names the target entry's `id`.
- `tombstone` — an earlier lesson should be retracted outright (it no longer applies, or was a mistake to log); `supersedes` names the target `id`, `content` is typically omitted, `reason` may explain why.

You need the target entry's `id` for either control type — read it off the log line you're correcting (or the digest that surfaced it), never guess it.

## 3 — Phrase and assemble the entry

Write `content` as **trigger → lesson → correction**, in that order, self-contained (a future agent reading only this line, with no other context, should be able to act on it), specific over vague, and systemic rather than personal — record what about the situation caused the mistake, never who made it.

Write one sentence for each of the three, 400 characters in all: the backing script refuses anything longer, because every digest prints the entry in full. Detail that does not fit stays in the commit, the Issue, `CONTEXT.md` or an ADR; name its path in the entry instead. For example:

> Trigger: adding a test under `scripts/lib/`. Lesson: `manifest-coverage.test.mjs` checks only tracked files, so the suite stays green until the file is committed. Correction: list it in `scripts/lib/dist-manifest.mjs` when you create it.

Fields you set (the backing script fills in `id`/`ts` itself — don't include them):

| Field        | Required on                   | Notes                                                                                                                                                   |
| ------------ | ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `type`       | every record                  | one value from step 2                                                                                                                                   |
| `content`    | every type except `tombstone` | trigger → lesson → correction                                                                                                                           |
| `feature`    | every lesson record           | the feature slug this came from — the primary key `seed:start`'s digest filters on. See "Which feature?" below; the script refuses a lesson without one |
| `tags`       | lesson records, optional      | free-form, lowercase-kebab convention                                                                                                                   |
| `session`    | lesson records, optional      | your session id, if you know it                                                                                                                         |
| `supersedes` | `supersede`/`tombstone` only  | the id of the entry being corrected or retracted                                                                                                        |
| `reason`     | `tombstone` only, optional    | why the entry is being retracted                                                                                                                        |

### Which feature?

`feature` is required on every lesson, because the digest filters on it — a lesson with no feature would be written, validated, committed, and then shown to nobody.

- **Working a ticket** — use its `.seed/issues/<feature-slug>/` slug. That's the common case and needs no thought.
- **No ticket claimed** (post-close `/seed fix`, ad-hoc work, the grill → `/seed spec` → `/seed tickets` front half) — name the feature whose area the work actually touched; the slugs are right there under `.seed/issues/`. If nothing fits, use the standing `fixes` catch-all `/seed fix` names for exactly this case (it creates `.seed/issues/fixes/spec.md` on first use).
- **Repo-global** — `"feature": "*"` surfaces the lesson in **every** ticket's digest, marked as repo-global. Earn it with one test: _would this still be true in a repo that never had this feature?_ A Windows newline trap passes. A quirk of one module's API does not.

`*` is never the fallback for "I'm not sure which feature." Every digest pays for a `*` entry forever, so an uncertain lesson goes to the closest feature, not to everyone.

## 4 — Write it through the backing script — never hand-edit the log

`npm run <script> -- <args>` mangles a multi-word or multi-line value (a real `content` field routinely has both) at the shell layer, and truncates silently at the first newline on Windows — the same trap `.claude/skills/seed/docs/issue-tracker.md` documents for `seed:close`'s `--note-file`. So the entry never goes on the command line: write it as a JSON file, then pass the path.

```bash
node .claude/skills/seed/scripts/seed.mjs remember --file <path-to-entry.json>
# or: seed.mjs remember --file <path-to-entry.json>
```

Example `entry.json`:

```json
{
  "type": "gotcha",
  "content": "Trigger: … Lesson: … Correction: …",
  "feature": "agent-memory",
  "tags": ["windows", "npm-run"]
}
```

Put the temp file wherever you'd put any other scratch file for this session (it's not part of the repo and shouldn't be committed) — the script only reads it, it doesn't need to live anywhere specific.

The script itself, in order: re-checks state (refuses on `paused`/`inactive` the same way step 0 does), runs the guardrail scan, checks the record against the schema, then appends one line to `.seed/memory/log.jsonl` — creating the file the first time anything is written. It generates `id` and `ts`; whatever you passed for those is ignored.

## 5 — On a guardrail block

The script refuses **before touching disk** if your content looks credential-shaped (a provider-prefixed key, a PEM block, a JWT, a long high-entropy token) — the earliest, cheapest place to catch that, per `.claude/skills/seed/docs/memory.md`. When it does:

- **Explain the block to whoever you're working with** — name the detector it reported (never repeat the flagged text itself).
- **Offer a redaction suggestion** — e.g. rewrite the entry with the literal secret replaced by `<REDACTED>` or a description of what it was ("an AWS access key" rather than the key itself).
- **Never apply that redaction silently and retry on your own** — a human should see and approve the rewritten content before it's written, the same way any guardrail hit deserves a look rather than an automatic workaround.
- **Never bypass the scan** to force the write through. If it's a genuine false positive (not a real secret), the two sanctioned escape hatches are documented in `.claude/skills/seed/docs/memory.md`: add the literal string `memory-allow-secret` into the entry's content and retry, or — for a line already in the log that a stricter rule flags later — list its `id` in `.seed/memory/allowlist.json`.

## 6 — Confirm

Report what was written: the `id`, `type`, and `feature`, and that it landed in `.seed/memory/log.jsonl`. Say so plainly when the `feature` is `*` — a repo-global lesson shows up in every digest from now on, which is worth a reader's attention rather than a silent detail.
