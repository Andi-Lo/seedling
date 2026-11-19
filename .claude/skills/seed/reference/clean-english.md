Write with clarity and vigor: one idea per sentence, direct verbs, every word load-bearing.

## The rules in practice

#### One claim per sentence

Split sentences that bundle unrelated ideas.

- "The service retries failed requests up to three times, and it also logs each retry with a timestamp, which is useful for debugging but can bloat the log file." → "The service retries failed requests up to three times. It logs each retry with a timestamp, which helps debugging but can bloat the log file."

#### Lead with the point

State the conclusion first, then the supporting detail.

- "Templates provide a starting point for creating new documents. … Consider creating a template if you often use the same layout." → "Save time by creating a document template with the styles and layouts you use most often."

#### Make the actor the subject

- "The config file is parsed by the loader." → "The loader parses the config file."
- "It must be done." → "You must do it."

#### Carry the action in a verb

- "The team performed an evaluation of the migration and made the decision to proceed." → "The team evaluated the migration and decided to proceed."

#### Say it once, in its strongest form

Cut the restatement that follows "in other words" or "which means".

- "The API is rate-limited, meaning that it limits the rate of requests." → "The API is rate-limited to 100 requests per minute."

#### End on the concrete point

Close each sentence where its meaning lands; cut trailing qualifiers and vague elaboration.

- "The migration failed because of a schema mismatch, although there could be other contributing factors depending on the environment." → "The migration failed because of a schema mismatch."

#### Keep every word load-bearing

Cut a word unless removing it changes the sentence: "basically", "essentially", "very", "really", "just", "simply", "easily", "it is important to note that", "in order to", "it is the case that", "for the purposes of", "at this point in time".

- "It is important to note that you basically just need to run the script in order to really see the effect." → "Run the script to see the effect."

#### Put statements in positive form

Say what is true.

- "This flag doesn't disable caching — it just skips the initial warm-up." → "This flag skips the initial cache warm-up; caching still runs afterward."
- "Don't forget to close the connection." → "Close the connection."

#### Define jargon on first use

Spell out acronyms and unfamiliar terms the first time they appear, or use plain ones.

- "Enable the RBAC policy before the CRD is applied, or the reconciler will error." → "Enable role-based access control (RBAC) before applying the CustomResourceDefinition (CRD), or the reconciler will error."

#### Match person to the artefact

Docs, READMEs, and guides address the reader as "you". Code comments, ADRs, and commit messages address no one, so name the subject.

- Doc: "Users must configure the API key before the client can be used." → "Configure your API key before you use the client."
- Comment: "You should note that this retries twice." → "The loader retries twice before giving up."
- ADR: "You need to use Postgres here." → "We chose Postgres for its `jsonb` indexing."

#### Give list items one grammatical form

- Validates the config / Building the output directory / Logs are written to stdout → Validates the config / Builds the output directory / Writes logs to stdout

#### Use one term per concept

Settle on one name and keep it.

- "The endpoint returns a 404 if the resource is missing. If the route can't find the item, the handler throws instead." → "The endpoint returns a 404 if the resource is missing. It throws instead if it can't find the item."

#### State the condition before the instruction

- "Click Save after you've confirmed all fields are filled in." → "After you confirm all fields are filled in, click Save."

#### Pitch at the reader's level

Work out what the reader already knows. Skip basics for experts; explain them for newcomers.

- To senior engineers, not "A Git commit is a snapshot of your repository…" but "This commit squashes the three WIP commits from the retry-logic branch into one."

#### Describe the state, not the transition

Write every sentence true for a reader who arrived today; git holds the transition.

- "The tracker no longer stores a single combined tickets file — each ticket now gets its own file." → "Each ticket is its own file under `issues/`."
- "As of ticket 14, the digest also renders repo-global lessons." → "The digest renders repo-global lessons alongside the claimed feature's own."

## Diagnostics: symptom to rule

On a review pass, each symptom calls for its rule.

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

## Reporting back

After editing, list only the rule names that changed something in this pass, with no quotes, explanations, or counts. The edited text is the evidence; give specifics only when the user asks. Example: "Applied: split bundled sentences, made the actor the subject, cut filler, put statements in positive form."
