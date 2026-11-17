# Logic Prototype

A single self-contained HTML file, a **shareable demo**, that lets anyone drive a state model by clicking buttons. Use it when the question is about **business logic, state transitions, or data shape**: things that look reasonable on paper and feel wrong once pushed through real cases. Since it needs no install, a designer, PM or domain expert can drive it, so it speaks their language, not the code's.

## When this is the right shape

- "I'm not sure if this state machine handles the edge case where X then Y."
- "Does this data model actually let me represent the case where..."
- "I want to feel out what the API should look like before writing it."
- Anything where someone wants to **press buttons and watch state change**.

A "what should this look like" question belongs in [UI Prototype](prototype-ui.md).

## Process

### 1. State the question

Before writing code, write one paragraph naming the state model and the question, in a visible intro at the top of the demo (not only a comment), so the answer can be checked against it later.

### 2. Isolate the logic in a portable module

Put the logic that answers the question in a single `<script>` block written as a small pure module that could be dropped into the real codebase. Pick the shape that fits the question, not the one easiest to wire to a page:

- **A pure reducer** `(state, action) => state`, when actions are discrete events and state is a single value.
- **A state machine** with explicit states and transitions, when which actions are legal right now is part of the question.
- **A small set of pure functions** over a plain data type, when there is no implicit current state.
- **A class or module with a clear method surface**, when the logic genuinely owns ongoing internal state.

Keep it pure: no DOM, no `document`, no button handlers inside it. The page calls into the module; nothing flows back.

### 3. Build the shareable HTML file

One file of plain HTML, CSS and JS, everything inline: no framework, bundler or server, so it opens by double-click and survives being emailed. Every label is in **domain language**; buttons and state read like the business, not the reducer, and plain words explain what happens.

Top to bottom:

1. **Title and one-line explanation** of what the demo explores (the question from step 1).
2. **Current state**: the full relevant state as a readable panel of labelled fields, not raw JSON, re-rendered after every click; call out what just changed where that helps.
3. **Free-play buttons**: one per action, always available, each dispatching its action and re-rendering.
4. **Guided walkthroughs**: one **scenario** per tab, each with a short plain-language description of the situation and what to watch for, then the ordered **buttons to press**. Each step is a real button that performs the action and moves to the next step. Starting a walkthrough resets to a known initial state.

Choose scenarios for the awkward cases: the happy path, a tricky edge case, an attempt at something that should be illegal.

Style: clean typography, generous spacing, one accent colour; no animations or gimmicks.

### 4. Hand it over

Send the file or open it for them. The valuable moments are "wait, that shouldn't be possible" and "huh, I assumed X": bugs in the idea. Add actions or scenarios when they ask.

### 5. Capture the answer and the prototype

Record the answer, then capture the prototype per [rule 6](prototype.md#rules-that-apply-to-both): the validated reducer, machine or functions lift into the real module, and the HTML shell goes to the throwaway branch as the primary source, where it stays re-runnable.

## Anti-patterns

- **Don't add tests.** A prototype that needs tests is no longer a prototype.
- **Don't wire it to the real database.** Use in-memory state unless the question is about persistence.
- **Don't generalise.** The prototype answers one question.
- **Don't blur the logic and the page.** A module that references the DOM, `document` or button handlers can no longer be lifted out.
- **Don't reach for a framework, bundler, or server.** It must stay one file the recipient double-clicks.
- **Don't ship the HTML shell into production.** Only the logic module is worth keeping.
