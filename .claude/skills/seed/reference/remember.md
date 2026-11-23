# /seed remember — the agent-memory write path

This command is the **single write path** to `.seed/memory/log.jsonl`, the per-project, append-only log of lessons a past session paid for. `.claude/skills/seed/docs/memory.md` holds the schema, the guardrail, and how the catalog reads the log. Run it on your own judgment: never unattended, and never as a step that writes on every ticket.

## 0 — Confirm the log is on

Read `.seed/memory/state.json` first. `active` and `local` proceed. A missing or unreadable file, `inactive`, or `paused` stops here: tell the user memory is off or frozen, and point at `seed.mjs memory-state active` (or `local`).

## 1 — Apply the capture-worthiness test

An entry earns its place only if **all four** hold:

1. **Costly** — rediscovering it costs real work, not a two-second lookup.
2. **Non-derivable** — `CONTEXT.md`, an ADR, a closure note, `git log`, and the code do not already hold it.
3. **Actionable** — you can write a Do and a Check: one step, and the evidence it leaves. A Do that satisfies a check without fixing its cause, such as reformatting code to get under a size limit, fails here; record the fix for the cause instead, such as splitting the file or folder by sub-concern.
4. **Recurring** — a future agent in this repo could hit the same wall. An unverified fix fails this test: hold off rather than log a guess.

If any fails, write nothing.

Route elsewhere when that fits, and skip the rest of this command:

- A durable, repo-wide fact (a term, an invariant, "we always do X") goes to `CONTEXT.md` via [domain-modeling](domain-modeling.md).
- A hard-to-reverse decision with a real trade-off goes to an ADR.

## 2 — Choose one record type

**Lesson types** (exactly one):

- `mistake` — did X, it failed because Y, do Z instead.
- `dead-end` — tried X, abandoned it because Y.
- `gotcha` — a real, undocumented, costly repo constraint.
- `recipe` — a verified, non-obvious working solution to reuse as-is.

**Control types** correct the log with a new line; never edit a past line:

- `supersede` — an earlier lesson is wrong, incomplete, or fixed. `content` is the corrected lesson in step 3's shape; `supersedes` names the target `id`.
- `tombstone` — retracts an earlier lesson. `supersedes` names the target `id`; `content` is usually omitted; `reason` may say why.

Read the target `id` off the log line, or resolve it from the catalog with `seed.mjs lesson <id8>`. Never guess it.

## 3 — Phrase and assemble the entry

Write `content` in four labelled parts, in this order:

- **When:** the moment the lesson applies.
- **Do:** the one step to take then.
- **Check:** the evidence the step happened.
- **Because:** the cost the lesson prevents.

400 characters in all. The backing script refuses a lesson or supersede with a missing or empty label, or over 400 characters. Detail that does not fit stays in the commit, the Issue, `CONTEXT.md`, or an ADR; name its path in the entry. Keep the entry self-contained, and record what about the situation caused the mistake, never who made it.

### Writing rules

- **When names a moment, not a topic:** a command about to run, a file about to change, a workflow step (claim, close, review, sweep), or a property of the Issue. Fails: "When: working from a spec." Passes: "When: claiming an Issue that cites a spec section."
- **Do is one step, verb first, that leaves something behind.** Fails: "Do: build every rule." Passes: "Do: add an acceptance criterion for each rule of the section no box covers."
- **Check names evidence another reader can see:** an output, a section, a box, a diff line. Without a Check, the Do is a goal. Fails: "Check: the rules are handled." Passes: "Check: every rule sentence maps to a box."
- **Because is one clause:** the cost the lesson prevents. Fails: "Because: quality matters, and skipping rules has caused trouble before." Passes: "Because: a rule with no box ships unbuilt and only the review catches it."
- **Some words mark a missing step:** ensure, make sure, be careful, remember to, consider, properly, and "always" or "never" with no step after it. Write the step instead. Fails: "Do: make sure the new file is registered." Passes: "Do: add the file to `MANIFEST.exclude` in `scripts/lib/dist-manifest.mjs`."
- **Files go by repository-relative path, in backticks.** Fails: "the manifest module". Passes: "`scripts/lib/dist-manifest.mjs`".
- **A When that names a file sets `paths`** to that file, or the narrowest glob covering it (`scripts/lib/dist-*.mjs`, `src/hooks/**`), so the lesson shows `stale` once the tree holds none of them. Fails: a When about `scripts/lib/dist-apply.mjs` with no `paths`. Passes: `"paths": ["scripts/lib/dist-apply.mjs"]`.
- **The self-test:** would an agent reading only this entry, at the When moment, do something different within the next minute? If not, rewrite it. Fails: "When: writing code. Do: be careful with dates." Passes: "When: a test reads today's date. Do: pass the date in as an argument."
- **Essays are docs.** A lesson that needs worked examples, a checklist, or several criteria belongs in a doc or a skill; log a one-line lesson that points at it. Fails: a Do that lists five greps and two worked examples. Passes: "Do: run the transition-word check in `docs/agents/writing.md` on the new prose."

### Worked example

Before, a goal with no moment, step, or evidence:

> Build every rule in the spec section an Issue points at, or stop and ask.

After:

> When: claiming an Issue that cites a spec section. Do: add an acceptance criterion for each rule of the section no box covers. Check: every rule sentence maps to a box. Because: a rule with no box ships unbuilt and only the review catches it.

### Fields

The [schema](../docs/memory.md#schema) defines each field. The script sets `id` and `ts`; leave them out.

| Field        | Required on                     | Notes                                                      |
| ------------ | ------------------------------- | ---------------------------------------------------------- |
| `type`       | every record                    | one value from step 2                                      |
| `content`    | every type except `tombstone`   | When / Do / Check / Because                                |
| `feature`    | every lesson record             | see "Which feature?" below                                 |
| `paths`      | lesson or `supersede`, optional | repository-relative globs of the files the lesson is about |
| `tags`       | lesson records, optional        | free-form, lowercase-kebab                                 |
| `session`    | lesson records, optional        | your session id, if you know it                            |
| `supersedes` | `supersede`/`tombstone` only    | the id of the entry being corrected or retracted           |
| `reason`     | `tombstone` only, optional      | why the entry is being retracted                           |

### Which feature?

`feature` records where the lesson came from; `seed.mjs lessons <feature>` filters on it.

- **Working a ticket** — its `.seed/issues/<feature-slug>/` slug.
- **No ticket claimed** (post-close `/seed fix`, ad-hoc work, grill → `/seed spec` → `/seed tickets`) — the feature under `.seed/issues/` whose area the work touched. If none fits, use `fixes`, the catch-all `/seed fix` creates at `.seed/issues/fixes/spec.md`.
- **Repo-global** — `"feature": "*"`, only if the lesson would still be true in a repo that never had this feature. A Windows newline trap passes; a quirk of one module's API does not.

`*` is never the fallback for an uncertain feature; an uncertain lesson goes to the closest feature.

## 4 — Write it through the backing script — never hand-edit the log

Write the entry as a JSON file in your session's scratch space, never in the repo, and pass its path; never put it on the command line.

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

`.claude/skills/seed/docs/memory.md` lists what the script checks, in order, before it appends.

## 5 — On a guardrail block

The script refuses before touching disk when content looks credential-shaped. Then:

- **Explain the block** to the user: name the detector it reported, never the flagged text.
- **Offer a redaction**, such as `<REDACTED>` or a description ("an AWS access key") in place of the secret.
- **Never apply the redaction and retry on your own.** The user approves the rewritten content first.
- **Never bypass the scan.** For a genuine false positive, use the escape hatches in `.claude/skills/seed/docs/memory.md`: the literal `memory-allow-secret` in the content, or the entry's `id` in `.seed/memory/allowlist.json` for a line already in the log.

## 6 — Confirm

Report the `id`, `type`, and `feature`, and that the entry landed in `.seed/memory/log.jsonl`. Say plainly when `feature` is `*`: the lesson is marked repo-global wherever it is listed.
