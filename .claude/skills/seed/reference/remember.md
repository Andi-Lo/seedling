# /seed remember — the agent-memory write path

`.seed/memory/log.jsonl` is a per-project, append-only log of lessons a past session paid for. Every session with memory on starts with its Lesson catalog, one line per lesson, and `seed.mjs lesson <id8>` prints a lesson in full. This skill is the log's **single write path** — see `.claude/skills/seed/docs/memory.md` for the schema and guardrail this wraps, and `.seed/issues/agent-memory/spec.md` for the full design. Ad hoc, by your own judgment; never unattended, and never in a loop that writes on every ticket regardless of whether anything worth keeping actually happened.

## 0 — Confirm the log is on

Read `.seed/memory/state.json`. Missing, unreadable, or `{"state": "inactive"}`/`{"state": "paused"}` all mean: stop here, tell the user briefly why (memory is off or frozen), and point at `seed.mjs memory-state active` (or `-- local`) if they want to turn it on. Don't spend effort assembling an entry that the backing script (step 4) is only going to refuse anyway — the state check is one small file read, do it first. `active` and `local` both proceed.

## 1 — Apply the capture-worthiness test

An entry earns its place only if **all four** hold (from wayfinder ticket `.seed/issues/agent-memory/issues/03-*.md`):

1. **Costly** — rediscovering this would cost real work, not a two-second lookup.
2. **Non-derivable** — not already sitting in `CONTEXT.md`, an ADR, a closure note, `git log`, or the code itself.
3. **Actionable** — you can write a Do and a Check: one step, and the evidence it leaves.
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

- `supersede` — an earlier lesson was wrong, incomplete, or has since been fixed; this entry's `content` is the corrected lesson, in step 3's shape, and `supersedes` names the target entry's `id`.
- `tombstone` — an earlier lesson should be retracted outright (it no longer applies, or was a mistake to log); `supersedes` names the target `id`, `content` is typically omitted, `reason` may explain why.

You need the target entry's `id` for either control type — read it off the log line you're correcting (or resolve the short id from the catalog with `seed.mjs lesson <id8>`), never guess it.

## 3 — Phrase and assemble the entry

Write `content` in four labelled parts, in this order:

- **When:** the moment the lesson applies.
- **Do:** the one step to take then.
- **Check:** the evidence the step happened.
- **Because:** the cost the lesson prevents.

400 characters in all. The backing script refuses a lesson or a supersede that lacks a label, or holds a label with no text after it, and anything longer than 400 characters, because an agent reads the whole entry each time a hook or `seed.mjs lesson` shows it, and the catalog cuts its line from the When. Detail that does not fit stays in the commit, the Issue, `CONTEXT.md` or an ADR; name its path in the entry instead. Keep the entry self-contained, and record what about the situation caused the mistake, never who made it.

### Writing rules

- **When names a moment, not a topic:** a command about to run, a file about to change, a workflow step (claim, close, review, sweep), or a property of the Issue. Fails: "When: working from a spec." Passes: "When: claiming an Issue that cites a spec section."
- **Do is one step, verb first, that leaves something behind.** Fails: "Do: build every rule." Passes: "Do: add an acceptance criterion for each rule of the section no box covers."
- **Check names evidence another reader can see:** an output, a section, a box, a diff line. Without a Check, the Do is a goal. Fails: "Check: the rules are handled." Passes: "Check: every rule sentence maps to a box."
- **Because is one clause:** the cost the lesson prevents. Fails: "Because: quality matters, and skipping rules has caused trouble before in several Batches." Passes: "Because: a rule with no box ships unbuilt and only the review catches it."
- **Some words mark a missing step:** ensure, make sure, be careful, remember to, consider, properly, and "always" or "never" with no step after it. Each names a goal; write the step that reaches it. Fails: "Do: make sure the new file is registered." Passes: "Do: add the file to `MANIFEST.exclude` in `scripts/lib/dist-manifest.mjs`."
- **Files go by repository-relative path, in backticks,** so a reader can open the file, and see when it no longer exists. Fails: "the manifest module". Passes: "`scripts/lib/dist-manifest.mjs`".
- **A When that names a file sets `paths`** to that file, or the narrowest glob covering the files it means (`scripts/lib/dist-*.mjs`, `src/hooks/**`). The lesson then shows `stale` once the tree holds none of them. Fails: a When about `scripts/lib/dist-apply.mjs` with no `paths`. Passes: `"paths": ["scripts/lib/dist-apply.mjs"]`.
- **The self-test:** would an agent reading only this entry, at the When moment, do something different within the next minute? If not, rewrite it. Fails: "When: writing code. Do: be careful with dates." Passes: "When: a test reads today's date. Do: pass the date in as an argument."
- **Essays are docs.** A lesson that needs worked examples, a checklist, or several criteria to be actionable belongs in a doc or a skill. Write it there and log a one-line lesson that points at it. Fails: a Do that lists five greps and two worked examples. Passes: "Do: run the transition-word check in `docs/agents/writing.md` on the new prose."

### Worked example

The velato digest held this lesson, and an agent read it at claim and still shipped a spec rule unbuilt:

> Build every rule in the spec section an Issue points at, or stop and ask.

It states a goal. It names no moment the agent would notice, no step that changes what the agent does next, and no evidence anyone could check afterwards. Rewritten:

> When: claiming an Issue that cites a spec section. Do: add an acceptance criterion for each rule of the section no box covers. Check: every rule sentence maps to a box. Because: a rule with no box ships unbuilt and only the review catches it.

### Fields

Fields you set (the backing script fills in `id`/`ts` itself — don't include them):

| Field        | Required on                     | Notes                                                                                                                                               |
| ------------ | ------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| `type`       | every record                    | one value from step 2                                                                                                                               |
| `content`    | every type except `tombstone`   | When / Do / Check / Because                                                                                                                         |
| `feature`    | every lesson record             | the feature slug this came from; `seed.mjs lessons <feature>` filters on it. See "Which feature?" below; the script refuses a lesson without one    |
| `paths`      | lesson or `supersede`, optional | repository-relative globs (`*`, `**`, `?`) of the files the lesson is about; a supersede without `paths` keeps the original's, and `[]` clears them |
| `tags`       | lesson records, optional        | free-form, lowercase-kebab convention                                                                                                               |
| `session`    | lesson records, optional        | your session id, if you know it                                                                                                                     |
| `supersedes` | `supersede`/`tombstone` only    | the id of the entry being corrected or retracted                                                                                                    |
| `reason`     | `tombstone` only, optional      | why the entry is being retracted                                                                                                                    |

### Which feature?

`feature` is required on every lesson: it records where the lesson came from, and `seed.mjs lessons <feature>` filters on it. It never decides who sees the lesson — the catalog lists every lesson to every session.

- **Working a ticket** — use its `.seed/issues/<feature-slug>/` slug. That's the common case and needs no thought.
- **No ticket claimed** (post-close `/seed fix`, ad-hoc work, the grill → `/seed spec` → `/seed tickets` front half) — name the feature whose area the work actually touched; the slugs are right there under `.seed/issues/`. If nothing fits, use the standing `fixes` catch-all `/seed fix` names for exactly this case (it creates `.seed/issues/fixes/spec.md` on first use).
- **Repo-global** — `"feature": "*"` marks the lesson as repo-global wherever it is listed: its truth belongs to the repository, not to one feature. Earn it with one test: _would this still be true in a repo that never had this feature?_ A Windows newline trap passes. A quirk of one module's API does not.

`*` is never the fallback for "I'm not sure which feature." An uncertain lesson goes to the closest feature, so the repo-global mark stays a claim a reader can trust.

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
  "content": "When: … Do: … Check: … Because: …",
  "feature": "agent-memory",
  "tags": ["windows", "npm-run"]
}
```

Put the temp file wherever you'd put any other scratch file for this session (it's not part of the repo and shouldn't be committed) — the script only reads it, it doesn't need to live anywhere specific.

The script itself, in order: re-checks state (refuses on `paused`/`inactive` the same way step 0 does), runs the guardrail scan, checks the record against the schema and the lesson shape, then appends one line to `.seed/memory/log.jsonl` — creating the file the first time anything is written. It generates `id` and `ts`; whatever you passed for those is ignored.

## 5 — On a guardrail block

The script refuses **before touching disk** if your content looks credential-shaped (a provider-prefixed key, a PEM block, a JWT, a long high-entropy token) — the earliest, cheapest place to catch that, per `.claude/skills/seed/docs/memory.md`. When it does:

- **Explain the block to whoever you're working with** — name the detector it reported (never repeat the flagged text itself).
- **Offer a redaction suggestion** — e.g. rewrite the entry with the literal secret replaced by `<REDACTED>` or a description of what it was ("an AWS access key" rather than the key itself).
- **Never apply that redaction silently and retry on your own** — a human should see and approve the rewritten content before it's written, the same way any guardrail hit deserves a look rather than an automatic workaround.
- **Never bypass the scan** to force the write through. If it's a genuine false positive (not a real secret), the two sanctioned escape hatches are documented in `.claude/skills/seed/docs/memory.md`: add the literal string `memory-allow-secret` into the entry's content and retry, or — for a line already in the log that a stricter rule flags later — list its `id` in `.seed/memory/allowlist.json`.

## 6 — Confirm

Report what was written: the `id`, `type`, and `feature`, and that it landed in `.seed/memory/log.jsonl`. Say so plainly when the `feature` is `*` — the lesson is marked repo-global wherever it is listed, which is worth a reader's attention rather than a silent detail.
