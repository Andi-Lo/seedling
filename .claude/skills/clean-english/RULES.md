# Clean English: examples, diagnostics, and sources

Each section below takes one rule from [SKILL.md](SKILL.md) and shows it working, why it works, and where it comes from. The rule itself is the heading — read SKILL.md for the statement, this file for the evidence.

## The rules in practice

### One claim per sentence

- **Before:** "The service retries failed requests up to three times, and it also logs each retry with a timestamp, which is useful for debugging but can bloat the log file."
- **After:** "The service retries failed requests up to three times. It logs each retry with a timestamp, which helps debugging but can bloat the log file."

**Why it works:** A reader holds one thread at a time. Each extra claim in a sentence is a thread they must keep open until the full stop.

**Sources:** WebAIM: "Write short sentences — readers tend to lose the main point of long, run-on sentences." Google Technical Writing One: "Develop at least four strategies to shorten sentences."

### Lead with the point

- **Before:** "Templates provide a starting point for creating new documents. A template can include the styles, formats, and page layouts you use frequently. Consider creating a template if you often use the same layout and style for documents."
- **After:** "Save time by creating a document template with the styles, formats, and layouts you use most often. Then reuse the template whenever you create a new document."

**Why it works:** The first sentence is where a reader decides whether to keep reading. Spending it on setup gambles their attention on a payoff they haven't seen yet.

**Source:** Microsoft Writing Style Guide (Top 10 tips): "Get to the point fast — Lead with what's most important. Front-load keywords for scanning."

### Make the actor the subject

- "The config file is parsed by the loader before the server is started." → "The loader parses the config file before starting the server."
- "It must be done." → "You must do it."

**Why it works:** Naming the actor tells the reader who to hold responsible and who to go look at. Dropping it leaves a fact with no owner, which reads as evasive.

**Sources:** WebAIM: "Use active voice." Google Developer Documentation Style Guide (Highlights): "Use active voice: make clear who's performing the action." Strunk, Rule 10: "The active voice is usually more direct and vigorous than the passive."

### Carry the action in a verb

- "The team performed an evaluation of the migration and made the decision to proceed." → "The team evaluated the migration and decided to proceed."
- "The dependencies can be installed by running `npm install`." → "Run `npm install` to install the dependencies."
- "Perform validation of the config." → "Validate the config."

**Why it works:** A noun built from a verb needs a second, weaker verb to prop it up, and the reader decodes the pair back into the action the writer started with.

**Sources:** digital.gov (Writing for understanding): "Avoid hidden verbs — Verbs are the fuel of writing... Hidden verbs (nominalizations) weaken sentences." Microsoft Writing Style Guide (Top 10 tips): "Revise weak writing — start each statement with a verb."

### Say it once, in its strongest form

- "The API is rate-limited, meaning that it limits the rate of requests." → "The API is rate-limited to 100 requests per minute."
- "The build is failing because the lockfile is out of sync with package.json — in other words, the dependency versions don't match, which is why the build fails." → "The build is failing because the lockfile is out of sync with `package.json`."
- "We should cache this response because it's expensive to compute, since recomputing it on every request wastes CPU time." → "We should cache this response because it's expensive to compute."

**Why it works:** A restatement carries the writer's own verdict on the first attempt: that it wasn't clear enough to stand. Readers take the hint and trust both versions less.

**Source:** Strunk, Rule 13: "Omit needless words."

### End on the concrete point

- "The migration failed because of a schema mismatch, although there could be other contributing factors depending on the environment and various edge cases that might come into play." → "The migration failed because of a schema mismatch."

**Why it works:** The tail of a sentence is the position of emphasis. Spending it on qualifiers puts the weakest material where the reader is listening hardest.

**Source:** Strunk, Rule 11: "Make definite assertions. Avoid tame, colorless, hesitating, non-committal language."

### Keep every word load-bearing

Beyond the single words SKILL.md lists, whole phrases fail the same test: "in order to", "it is the case that", "for the purposes of", "at this point in time".

- "It is important to note that you basically just need to run the script in order to really see the effect." → "Run the script to see the effect."
- "The system can easily perform validation of the input." → "The system validates the input."

**Why it works:** Filler is indistinguishable from content until the reader has processed it. They pay the parsing cost on every word and collect meaning from only some.

**Sources:** Google Developer Documentation Style Guide (Word list): flags "just", "simply", "easily" as filler that can be deleted without loss of meaning. WebAIM: "Omit needless words. Vigorous writing is concise." Strunk, Rule 13: "A sentence should contain no unnecessary words."

### Put statements in positive form

- "This flag doesn't disable caching — it just skips the initial warm-up." → "This flag skips the initial cache warm-up; caching still runs afterward."
- "Don't forget to close the connection." → "Close the connection."

**Why it works:** A negated claim makes the reader build the thing being denied, then delete it. The positive form skips that step, and stacked negations ("doesn't fail to") multiply it.

**Source:** Strunk, Rule 11: "Put statements in positive form."

### Define jargon on first use

- "Enable the RBAC policy before the CRD is applied, or the reconciler will error." → "Enable role-based access control (RBAC) before applying the CustomResourceDefinition (CRD), or the reconciler will error."

**Why it works:** An undefined term splits the audience into those who already knew and those who now have to leave the document to find out.

**Sources:** WebAIM: "Explain acronyms and abbreviations — expand unfamiliar terms on first use." Google Developer Documentation Style Guide (Voice and tone): avoid "Buzzwords or technical jargon."

### Match person to the artefact

Docs, READMEs, guides — the reader is being addressed, so address them:

- "Users must configure the API key before the client can be used." → "Configure your API key before you use the client."

Code comments, ADRs, commit messages — no reader is being instructed, so name the subject instead:

- "You should note that this retries twice." → "The loader retries twice before giving up."
- "You need to use Postgres here." → "We chose Postgres for its `jsonb` indexing."

**Why it works:** Second person makes responsibility concrete when there is a reader to carry it. Forced onto a comment or a decision record, it invents an addressee who doesn't exist and reads as a lecture.

**Sources:** Google Developer Documentation Style Guide (Highlights): "Use second person: 'you' rather than 'we'." WebAIM: "Write for your audience."

### Give list items one grammatical form

- **Before:** Validates the config / Building the output directory / Logs are written to stdout
- **After:** Validates the config / Builds the output directory / Writes logs to stdout

**Why it works:** A consistent form lets the reader learn the pattern once and apply it down the list. A mixed one restarts the parse at every item.

**Source:** WebAIM: "Use parallel construction — make sure that the sentence construction is consistent within itself."

### Use one term per concept

- **Before:** "The endpoint returns a 404 if the resource is missing. If the route can't find the item, the handler throws instead."
- **After:** "The endpoint returns a 404 if the resource is missing. It throws instead if it can't find the item."

**Why it works:** Readers assume a new word means a new thing. Three names for one concept implies three concepts and sends them looking for the distinction.

**Source:** Google Developer Documentation Style Guide (Word list) and Google Technical Writing One: consistent terminology reduces reader inference.

### State the condition before the instruction

- "Click Save after you've confirmed all fields are filled in." → "After you confirm all fields are filled in, click Save."

**Why it works:** A reader who meets the action first may already have taken it by the time the condition arrives.

**Source:** Google Developer Documentation Style Guide (Highlights): "Put conditions before instructions, not after."

### Pitch at the reader's level

- **Over-explaining to senior engineers:** "A Git commit is a snapshot of your repository at a point in time, created using the `git commit` command..."
- **Right level:** "This commit squashes the three WIP commits from the retry-logic branch into one."

**Why it works:** The same sentence is wasted on one audience and useless to another. Fixing the audience first fixes the level of every sentence after it.

**Source:** WebAIM: "Write for your audience — adapt complexity based on readers' education and expertise levels."

---

## Diagnostics: symptom to rule

For a review pass. Each symptom is a surface signal; the rule is what to apply.

| Symptom in the draft                                             | Rule to apply                       |
| ---------------------------------------------------------------- | ----------------------------------- |
| "in other words", "meaning that", "which is why"                   | Say it once, in its strongest form  |
| Sentence trails into "although…", "depending on…", "various…"      | End on the concrete point           |
| "basically", "just", "simply", "it is important to note that"      | Keep every word load-bearing        |
| "perform validation of", "make a decision", "provide support for"  | Carry the action in a verb          |
| "is parsed by", "must be done", "was configured"                   | Make the actor the subject          |
| Three claims joined by "and … which … but"                         | One claim per sentence              |
| "doesn't not", "avoid failing to", "don't forget to"               | Put statements in positive form     |
| A bare acronym on first appearance                                 | Define jargon on first use          |
| "you" inside a code comment or ADR                                 | Match person to the artefact        |
| A list mixing "Validates…" with "Building…"                        | Give list items one grammatical form |
| The same thing called "endpoint", then "route"                     | Use one term per concept            |
| "Click Save after you've confirmed…"                               | State the condition before the instruction |
| Definitions of terms the audience uses daily                       | Pitch at the reader's level         |
| Setup paragraph before the conclusion                              | Lead with the point                 |

---

## Research sources

- **WebAIM — Writing Clearly and Simply** (https://webaim.org/techniques/writing/#guidelines) — accessibility-focused plain-writing guidelines on audience awareness, paragraph structure, active voice, parallel construction, sentence length, and omitting needless words.
- **Microsoft Writing Style Guide — Top 10 tips for style and voice** (https://learn.microsoft.com/en-us/style-guide/top-10-tips-style-voice) — ten concrete before/after rules on brevity, plain speech, contractions, front-loading, weak-phrasing removal, and punctuation.
- **Google Developer Documentation Style Guide — Highlights** (https://developers.google.com/style/highlights) — condensed rule list: second person, active voice, conditions-before-instructions, list/formatting conventions.
- **Google Developer Documentation Style Guide — Word list** (https://developers.google.com/style/word-list) — specific word-by-word guidance, including filler words and biased/vague terminology.
- **Google Developer Documentation Style Guide — Voice and tone** (https://developers.google.com/style/tone) — conversational-but-informative tone, no filler politeness, avoiding jargon and figurative language.
- **digital.gov — Writing for understanding** (https://digital.gov/guides/plain-language/writing) — active voice, present tense, avoiding nominalizations, shorter words and sections.
- **Strunk, _The Elements of Style_** — classic supplementary source, particularly Rules 10 ("Use the active voice"), 11 ("Put statements in positive form" and "Make definite assertions"), and 13 ("Omit needless words").
