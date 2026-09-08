---
name: clean-english
description: Vigorous-writing rules for prose committed to a repository — markdown docs, READMEs, ADRs, code comments, commit messages, and PR descriptions. Use when writing or revising any of those. Does not cover chat replies, generated code, or user-facing product copy.
---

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

[RULES.md](RULES.md) holds the before/after examples, a symptom-to-rule diagnostic table for review passes, and the sources behind each rule.

## Reporting back

After editing, summarize the pass as a short list of the rule names above that actually fired — nothing more. No before/after quotes, no per-rule explanation, no counts. The edited text is the evidence; the summary is an index into it, not a re-explanation of it.

Example: "Applied: split bundled sentences, made the actor the subject, cut filler, put statements in positive form."

Only name a rule if it changed something in this pass. If the user wants the specifics behind an item, they'll ask — don't front-load them.
