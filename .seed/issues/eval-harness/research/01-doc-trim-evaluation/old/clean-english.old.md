Write with clarity and vigor: one idea per sentence, direct verbs, every word load-bearing.

## The rules

**One claim per sentence.** Split sentences that bundle unrelated ideas. Readers parse one idea at a time; extra claims force re-reading.

**Lead with the point.** State the conclusion first, then the supporting detail. Readers skim beginnings, so put the essential fact where they will find it.

**Make the actor the subject.** "The loader parses the config file", not "The config file is parsed by the loader." The reader learns who acts, not just what happened.

**Carry the action in a verb.** "decide", not "make a decision"; "validate", not "perform validation of". Verbs carry weight; nouns built from verbs bury it.

**Say it once, in its strongest form.** State the point and move on. A second pass in different words — "in other words", "which means" — reads as doubt that the first landed.

**End on the concrete point.** Close each sentence where its meaning lands, ahead of trailing qualifiers and vague elaboration. Commit to what you've said.

**Keep every word load-bearing.** A word earns its place by changing the sentence when removed. "basically", "essentially", "very", "really", "just", "simply", "easily", and "it is important to note that" fail that test.

**Put statements in positive form.** Say what is true: "This flag skips the cache warm-up", not "This flag doesn't disable caching." Readers resolve a positive claim in one pass and a negated one in two.

**Define jargon on first use.** Spell out acronyms and unfamiliar terms the first time they appear, or reach for plain ones instead.

**Match person to the artefact.** Docs, READMEs, and guides address a reader: write to "you" — "Configure your API key" beats "The API key must be configured." Code comments, ADRs, and commit messages address no one: name the subject instead — "The loader retries twice", "We chose Postgres because…".

**Give list items one grammatical form.** All imperatives, or all noun phrases, or all third-person verbs — one shape per list.

**Use one term per concept.** Settle on "endpoint" or "route" or "handler" and keep it. Alternating synonyms makes the reader infer that two words name one thing.

**State the condition before the instruction.** "After you confirm all fields are filled in, click Save." The reader knows what to check before learning what to do.

**Pitch at the reader's level.** Work out what your reader already knows before writing. Experts skim past explained basics; newcomers stall on assumed ones.

**Describe the state, not the transition.** Docs describe the state; git describes the transition. Write every sentence to be true for a reader who arrived today, with no memory of what came before.

[Examples and diagnostics](#clean-english-examples-diagnostics) below hold the before/after examples, a symptom-to-rule diagnostic table for review passes, and the sources behind each rule.

## Reporting back

After editing, summarize the pass as a short list of the rule names above that actually fired — nothing more. No before/after quotes, no per-rule explanation, no counts. The edited text is the evidence; the summary is an index into it, not a re-explanation of it.

Example: "Applied: split bundled sentences, made the actor the subject, cut filler, put statements in positive form."

Only name a rule if it changed something in this pass. If the user wants the specifics behind an item, they'll ask — don't front-load them.

## Clean English: examples, diagnostics

Each section below takes one rule from [The rules](#the-rules) above and shows it working and where it comes from. The rule itself is the heading — read The rules for the statement and the mechanism behind it, this section for the evidence.

### The rules in practice

#### One claim per sentence

- **Before:** "The service retries failed requests up to three times, and it also logs each retry with a timestamp, which is useful for debugging but can bloat the log file."
- **After:** "The service retries failed requests up to three times. It logs each retry with a timestamp, which helps debugging but can bloat the log file."

#### Lead with the point

- **Before:** "Templates provide a starting point for creating new documents. A template can include the styles, formats, and page layouts you use frequently. Consider creating a template if you often use the same layout and style for documents."
- **After:** "Save time by creating a document template with the styles, formats, and layouts you use most often. Then reuse the template whenever you create a new document."

#### Make the actor the subject

- "The config file is parsed by the loader before the server is started." → "The loader parses the config file before starting the server."
- "It must be done." → "You must do it."

#### Carry the action in a verb

- "The team performed an evaluation of the migration and made the decision to proceed." → "The team evaluated the migration and decided to proceed."
- "The dependencies can be installed by running `npm install`." → "Run `npm install` to install the dependencies."
- "Perform validation of the config." → "Validate the config."

#### Say it once, in its strongest form

- "The API is rate-limited, meaning that it limits the rate of requests." → "The API is rate-limited to 100 requests per minute."
- "The build is failing because the lockfile is out of sync with package.json — in other words, the dependency versions don't match, which is why the build fails." → "The build is failing because the lockfile is out of sync with `package.json`."
- "We should cache this response because it's expensive to compute, since recomputing it on every request wastes CPU time." → "We should cache this response because it's expensive to compute."

#### End on the concrete point

- "The migration failed because of a schema mismatch, although there could be other contributing factors depending on the environment and various edge cases that might come into play." → "The migration failed because of a schema mismatch."

#### Keep every word load-bearing

Beyond the single words The rules lists, whole phrases fail the same test: "in order to", "it is the case that", "for the purposes of", "at this point in time".

- "It is important to note that you basically just need to run the script in order to really see the effect." → "Run the script to see the effect."
- "The system can easily perform validation of the input." → "The system validates the input."

#### Put statements in positive form

- "This flag doesn't disable caching — it just skips the initial warm-up." → "This flag skips the initial cache warm-up; caching still runs afterward."
- "Don't forget to close the connection." → "Close the connection."

#### Define jargon on first use

- "Enable the RBAC policy before the CRD is applied, or the reconciler will error." → "Enable role-based access control (RBAC) before applying the CustomResourceDefinition (CRD), or the reconciler will error."

#### Match person to the artefact

Docs, READMEs, guides — the reader is being addressed, so address them:

- "Users must configure the API key before the client can be used." → "Configure your API key before you use the client."

Code comments, ADRs, commit messages — no reader is being instructed, so name the subject instead:

- "You should note that this retries twice." → "The loader retries twice before giving up."
- "You need to use Postgres here." → "We chose Postgres for its `jsonb` indexing."

#### Give list items one grammatical form

- **Before:** Validates the config / Building the output directory / Logs are written to stdout
- **After:** Validates the config / Builds the output directory / Writes logs to stdout

#### Use one term per concept

- **Before:** "The endpoint returns a 404 if the resource is missing. If the route can't find the item, the handler throws instead."
- **After:** "The endpoint returns a 404 if the resource is missing. It throws instead if it can't find the item."

#### State the condition before the instruction

- "Click Save after you've confirmed all fields are filled in." → "After you confirm all fields are filled in, click Save."

#### Pitch at the reader's level

- **Over-explaining to senior engineers:** "A Git commit is a snapshot of your repository at a point in time, created using the `git commit` command..."
- **Right level:** "This commit squashes the three WIP commits from the retry-logic branch into one."

#### Describe the state, not the transition

- **Before:** "The tracker no longer stores a single combined tickets file — each ticket now gets its own file, replacing the old format." → "Each ticket is its own file under `issues/`."
- **Before:** "As of ticket 14, the digest also renders repo-global lessons." → "The digest renders repo-global lessons alongside the claimed feature's own."

---

### Diagnostics: symptom to rule

For a review pass. Each symptom is a surface signal; the rule is what to apply.

| Symptom in the draft                                                            | Rule to apply                              |
| ------------------------------------------------------------------------------- | ------------------------------------------ |
| "in other words", "meaning that", "which is why"                                | Say it once, in its strongest form         |
| Sentence trails into "although…", "depending on…", "various…"                   | End on the concrete point                  |
| "basically", "just", "simply", "it is important to note that"                   | Keep every word load-bearing               |
| "perform validation of", "make a decision", "provide support for"               | Carry the action in a verb                 |
| "is parsed by", "must be done", "was configured"                                | Make the actor the subject                 |
| Three claims joined by "and … which … but"                                      | One claim per sentence                     |
| "doesn't not", "avoid failing to", "don't forget to"                            | Put statements in positive form            |
| A bare acronym on first appearance                                              | Define jargon on first use                 |
| "you" inside a code comment or ADR                                              | Match person to the artefact               |
| A list mixing "Validates…" with "Building…"                                     | Give list items one grammatical form       |
| The same thing called "endpoint", then "route"                                  | Use one term per concept                   |
| "Click Save after you've confirmed…"                                            | State the condition before the instruction |
| Definitions of terms the audience uses daily                                    | Pitch at the reader's level                |
| Setup paragraph before the conclusion                                           | Lead with the point                        |
| "no longer", "previously", "used to", "the old", "replacing", "as of ticket #N" | Describe the state, not the transition     |

---
