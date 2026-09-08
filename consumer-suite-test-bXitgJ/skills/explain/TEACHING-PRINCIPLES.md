# Why this structure: teaching principles behind `explain`

Research on how people learn technical material, applied to explaining code.

## Cognitive load theory (Sweller)

Working memory is small. Every unfamiliar symbol, acronym, or jumped-to file
competes for the same limited slots. A line-by-line walkthrough maximizes
intrinsic + extraneous load at once — the reader tracks syntax *and* architecture
simultaneously and retains neither.

**Applied here**: strip mechanical detail (imports, boilerplate, obvious getters)
so the reader's attention budget goes to the 2-4 concepts that actually matter.
That's why the skill explicitly picks a small number of "carries the most
explanatory weight" items rather than covering every file evenly.

## Layers of abstraction: Why → What → How

Effective technical explanations move from motivation to shape to mechanism,
not the reverse. Starting with implementation details before the reader knows
*why* the code exists forces them to hold mechanism in memory with nowhere to
attach it. Starting with "why" gives them a hook every subsequent detail can
attach to.

**Applied here**: the Why/What/How structure is not cosmetic ordering — Why
frames the reader's mental model, What bounds it, How fills it in. Each section
should be answerable without reading the next one.

## Worked examples over abstract description

Learners with less experience in a domain learn faster from a worked example
(a concrete instance solved end-to-end) than from abstract principles alone —
the "worked example effect." But once someone is past the novice stage,
abstract principles paired with a fully worked example beat the example alone.

**Applied here**: point at real files/symbols in *this* codebase rather than
describing patterns in the abstract ("a factory pattern") — ground every
concept in the actual code that was written, named by file and symbol.

## Feynman technique as an authoring check, not a reader exercise

You (the author) should be able to explain each concept in one plain sentence
before writing it into the doc. If you can't, that's a signal you're
paraphrasing code you don't actually understand yet — go read it properly
first. This is a discipline for producing the doc, not something the reader
does.

## Elaborative interrogation ("why" over "what")

Asking and answering "why is it done this way" produces better retention than
stating facts ("it is done this way"). This is why each pattern/concept in the
How section must include *why it was chosen over the obvious alternative*, not
just what it is.

## Signal over completeness

A shorter, well-curated document that a reader actually finishes beats an
exhaustive one they abandon. Optimize for "read in one sitting," not "covers
100% of the diff."
