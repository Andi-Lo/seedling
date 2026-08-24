# Clean English: detailed rules and examples

This file contains the detailed rules, before/after examples, and research sources backing the vigorous-writing guidelines in [SKILL.md](SKILL.md). Read this when you need to understand why a rule exists or see extended examples.

## The seven failures to avoid

These patterns kill clarity. Each one repeats or obscures the main point instead of stating it once, directly.

### Restate — the core failure

**The pattern:** Say the same point twice in different words within a sentence or paragraph.

**Examples:**
- "The API is rate-limited, meaning that it limits the rate of requests." → "The API is rate-limited to 100 requests per minute."
- "The build is failing because the lockfile is out of sync with package.json — in other words, the dependency versions don't match, which is why the build fails." → "The build is failing because the lockfile is out of sync with `package.json`."
- "We should cache this response because it's expensive to compute, since recomputing it on every request wastes CPU time." → "We should cache this response because it's expensive to compute."

**Why it fails:** Restatement signals uncertainty. It reads as "I'm not confident you understood, so I'll say it again." Readers sense the doubt and lose confidence in the writer.

**Source:** Strunk, *The Elements of Style*, Rule 13: "Omit needless words."

### Hedge — trailing into doubt

**The pattern:** End a sentence with qualifiers, caveats, or vague elaboration that adds no new information.

**Examples:**
- "The migration failed because of a schema mismatch, although there could be other contributing factors depending on the environment and various edge cases that might come into play." → "The migration failed because of a schema mismatch."
- "This flag doesn't not disable caching — it just skips the initial warm-up." → "This flag skips the initial cache warm-up; caching still runs afterward."

**Why it fails:** Hedging reads as non-commitment. You undermine your own statement by trailing into doubt, and the reader finishes the sentence less convinced than they started.

**Source:** Strunk, Rule 11: "Make definite assertions. Avoid tame, colorless, hesitating, non-committal language."

### Clutter — filler words

**The pattern:** Include words that carry no meaning.

**Filler words to delete:**
- "basically", "essentially", "very", "really", "just", "simply", "easily"
- Wordy phrasings: "it is important to note that", "in order to", "it is the case that"

**Examples:**
- "It is important to note that you basically just need to run the script in order to really see the effect." → "Run the script to see the effect."
- "The system can easily perform validation of the input." → "The system validates the input."

**Why it fails:** Filler dilutes every sentence it touches. Readers work through extra words to find meaning that isn't there.

**Sources:**
- Google Developer Documentation Style Guide (Word list): flags "just", "simply", "easily" as filler that can be deleted without loss of meaning.
- WebAIM (Writing Techniques): "Omit needless words. Vigorous writing is concise."
- Strunk, Rule 13: "A sentence should contain no unnecessary words."

### Nominalizations — verbs hidden in nouns

**The pattern:** Use a noun form of a verb plus a weak supporting verb instead of the verb itself.

**Examples:**
- "The team performed an evaluation of the migration and made the decision to proceed." → "The team evaluated the migration and decided to proceed."
- "The dependencies can be installed by running `npm install`." → "Run `npm install` to install the dependencies."
- "Perform validation of the config." → "Validate the config."

**Why it fails:** Nominalizations bury the action. The reader has to decode noun + weak verb back into an action, and the sentence loses directness and force.

**Sources:**
- digital.gov (Writing for understanding): "Avoid hidden verbs — Verbs are the fuel of writing... Hidden verbs (nominalizations) weaken sentences."
- Microsoft Writing Style Guide (Top 10 tips): "Revise weak writing — start each statement with a verb... avoid weak phrasing like _there is_, _there are_, and _there were_."

### Passive voice — when the actor disappears

**The pattern:** Make the object the subject and push the actor out of the sentence or into an "by" phrase.

**Examples:**
- "The config file is parsed by the loader before the server is started." → "The loader parses the config file before starting the server."
- "It must be done." → "You must do it."

**Why it fails:** Passive voice obscures who does what. Readers know what happened, not who made it happen. It also distances responsibility and reads as evasive.

**Sources:**
- WebAIM: "Use active voice."
- Google Developer Documentation Style Guide (Highlights): "Use active voice: make clear who's performing the action."
- Strunk, Rule 10: "The active voice is usually more direct and vigorous than the passive."

### Long sentences — too many ideas at once

**The pattern:** Bundle multiple claims into one sentence, forcing the reader to hold many threads.

**Example:**
- "The service retries failed requests up to three times, and it also logs each retry with a timestamp, which is useful for debugging but can bloat the log file." 
- Better: "The service retries failed requests up to three times. It logs each retry with a timestamp, which helps debugging but can bloat the log file."

**Why it fails:** Long sentences are harder to parse. Readers lose the main point in the pile of ideas.

**Sources:**
- WebAIM: "Write short sentences — readers tend to lose the main point of long, run-on sentences."
- Google Technical Writing One: "Develop at least four strategies to shorten sentences."

### Vague jargon and acronyms — no definition on first use

**The pattern:** Use an acronym or specialized term without explaining it.

**Examples:**
- "Enable the RBAC policy before the CRD is applied, or the reconciler will error." → "Enable role-based access control (RBAC) before applying the CustomResourceDefinition (CRD), or the reconciler will error."

**Why it fails:** Jargon excludes readers who don't share your vocabulary. It reads as inside-baseball, and non-experts have no way to follow.

**Sources:**
- WebAIM: "Explain acronyms and abbreviations — expand unfamiliar terms on first use. Avoid slang and jargon."
- Google Developer Documentation Style Guide (Voice and tone): avoid "Buzzwords or technical jargon."

---

## The positive targets: what to do instead

Restatement, hedging, and clutter are what *not* to do. Here's what to do:

### Front-load the point (BLUF)

**The rule:** State the conclusion or most important fact first; put supporting detail after, not before.

**Example:**
- **Before:** "Templates provide a starting point for creating new documents. A template can include the styles, formats, and page layouts you use frequently. Consider creating a template if you often use the same layout and style for documents."
- **After:** "Save time by creating a document template with the styles, formats, and layouts you use most often. Then reuse the template whenever you create a new document."

**Why it works:** Readers skim. The first sentence is where they decide whether to keep reading. Put the payoff first, and readers stay engaged.

**Source:** Microsoft Writing Style Guide (Top 10 tips), "Get to the point fast — Lead with what's most important. Front-load keywords for scanning."

### Use second person

**The rule:** Write to "you," not "the user" or an impersonal construction.

**Examples:**
- "Users must configure the API key before the client can be used." → "Configure your API key before you use the client."
- "Installation is performed by running npm install." → "Run `npm install` to install the dependencies."

**Why it works:** Second person is direct and clear. It puts the reader at the center and makes responsibility concrete.

**Source:** Google Developer Documentation Style Guide (Highlights): "Use second person: 'you' rather than 'we'."

### Parallel structure in lists

**The rule:** Give every item in a list the same grammatical form (all imperative verbs, all noun phrases, etc.).

**Example:**
- **Before:**
  - Validates the config
  - Building the output directory
  - Logs are written to stdout
- **After:**
  - Validates the config
  - Builds the output directory
  - Writes logs to stdout

**Why it works:** Parallel structure reduces cognitive load. Readers don't have to decode a different grammatical form for each item.

**Source:** WebAIM: "Use parallel construction — make sure that the sentence construction is consistent within itself."

### Consistent terminology — use one term for one concept

**The rule:** Pick one term for a concept and use it everywhere; don't alternate between synonyms ("endpoint" / "route" / "handler") for the same thing.

**Example:**
- **Before:** "The endpoint returns a 404 if the resource is missing. If the route can't find the item, the handler throws instead."
- **After:** "The endpoint returns a 404 if the resource is missing. It throws instead if it can't find the item."

**Why it works:** Varying terminology forces the reader to infer that synonyms mean the same thing, adding unnecessary work.

**Source:** Google Developer Documentation Style Guide (Word list) and Google Technical Writing One: consistent terminology reduces reader inference.

### Put conditions before instructions

**The rule:** State the precondition first, then the action — not the other way around, which forces the reader to re-read.

**Examples:**
- "Click Save after you've confirmed all fields are filled in." → "After you confirm all fields are filled in, click Save."

**Why it works:** When the condition comes first, the reader knows what to check before reading what to do. If it comes last, they have to re-read the instruction in light of the condition.

**Source:** Google Developer Documentation Style Guide (Highlights): "Put conditions before instructions, not after."

---

## Write for your audience

**The rule:** Before writing, identify what the reader already knows and needs to learn. Don't over-explain to experts or under-explain to newcomers.

**Example:**
- **Over-explaining to senior engineers:** "A Git commit is a snapshot of your repository at a point in time, created using the `git commit` command..."
- **Right level:** "This commit squashes the three WIP commits from the retry-logic branch into one."

**Why it works:** Prose written for the wrong audience either wastes time (over-explaining) or loses readers (under-explaining). Knowing your audience lets you pitch at exactly the right level.

**Source:** WebAIM: "Write for your audience — adapt complexity based on readers' education and expertise levels."

---

## Research sources

This skill draws from:

- **WebAIM — Writing Clearly and Simply** (https://webaim.org/techniques/writing/#guidelines) — accessibility-focused plain-writing guidelines on audience awareness, paragraph structure, active voice, parallel construction, sentence length, and omitting needless words.
- **Microsoft Writing Style Guide — Top 10 tips for style and voice** (https://learn.microsoft.com/en-us/style-guide/top-10-tips-style-voice) — ten concrete before/after rules on brevity, plain speech, contractions, front-loading, weak-phrasing removal, and punctuation.
- **Google Developer Documentation Style Guide — Highlights** (https://developers.google.com/style/highlights) — condensed rule list: second person, active voice, conditions-before-instructions, list/formatting conventions.
- **Google Developer Documentation Style Guide — Word list** (https://developers.google.com/style/word-list) — specific word-by-word guidance, including filler words and biased/vague terminology.
- **Google Developer Documentation Style Guide — Voice and tone** (https://developers.google.com/style/tone) — conversational-but-informative tone, no filler politeness, avoiding jargon and figurative language.
- **digital.gov — Writing for understanding** (https://digital.gov/guides/plain-language/writing) — active voice, present tense, avoiding nominalizations, shorter words and sections.
- **Strunk, *The Elements of Style*** — classic supplementary source, particularly Rules 10 ("Use the active voice"), 11 ("Put statements in positive form"), and 13 ("Omit needless words").
