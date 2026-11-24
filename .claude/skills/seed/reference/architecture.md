# Improve Codebase Architecture

Surface two kinds of architectural friction, for testability and AI-navigability: **deepening opportunities**, refactors that turn shallow modules into deep ones, and **placement drift**, files that sit where the project's own conventions say they should not.

- The [codebase-design](codebase-design.md) method supplies the vocabulary (**module**, **interface**, **depth**, **seam**, **adapter**, **leverage**, **locality**) and principles. Use its terms exactly in every suggestion.
- `CONTEXT.md` names the domain concepts that make good seams. The ADRs record decisions this command does not re-litigate.
- The architecture document's Structural Conventions, written by the [document-architecture](document-architecture.md) method, say how each area groups its files and when a folder must split. A nested `AGENTS.md` or `CLAUDE.md` may state a folder rule of its own. Resolve the architecture document, the ADR directory, and the nested instruction files per [Architecture sources](../docs/architecture-document.md). Judge placement drift against these conventions and folder rules only, never your own taste. With no conventions written, say so in the report and recommend writing them before judging placement.

## Process

### 1. Explore

Scope before you scan, and weight recently changed code: deepening pays off in future changes.

- If the user named a direction (a module, a subsystem, a pain point), take it.
- Otherwise, find the hot spots, files and areas that keep recurring, in a long stretch of `git log --oneline`, and look there first. If the changes scatter with no clear hot spot, widen the net.

Read `CONTEXT.md` and the area's ADRs first. Then spawn a sub-agent to walk the codebase organically, passing each architecture source's resolved path or explicit absence. It notes friction:

- one concept that needs bouncing between many small modules;
- **shallow** modules, with an interface nearly as complex as the implementation;
- pure functions extracted for testability while the real bugs hide in how they're called (no **locality**);
- tightly-coupled modules leaking across their seams;
- code that is untested, or hard to test through its current interface.

Apply the [deletion test](codebase-design.md#principles) to anything you suspect is shallow. If deleting it would let its complexity collapse into one place (a pass-through whose logic merges into a deeper module), it is a deepening candidate; if the complexity would reappear across N callers, it already earns its keep. Name each candidate in codebase-design terms, used exactly.

The same walk surveys **placement drift** against the Structural Conventions:

- **Files outside their area**: a module whose concern belongs to another area's row.
- **Flat dumps**: a folder past its convention's limit, its files not grouped by sub-concern. `seed.mjs check-structure` counts the folders a branch adds to; this survey covers the whole tree.
- **Junk drawers**: a folder named for a kind of file (`utils/`, `helpers/`, `lib/`, `misc/`) or holding unrelated concerns, where the conventions group by feature.

### 2. Present candidates as an HTML report

Write a self-contained HTML file to `<tmpdir>/architecture-review-<timestamp>.html`, outside the repo and fresh each run. `<tmpdir>` is `$TMPDIR`, else `/tmp` (`%TEMP%` on Windows). Open it (`xdg-open <path>` on Linux, `open <path>` on macOS, `start <path>` on Windows) and tell the user its absolute path.

Follow [HTML Report Format](architecture-report.md). Each deepening candidate is a [candidate card](architecture-report.md#candidate-card) with a before/after visualisation, and the report ends with the [top recommendation](architecture-report.md#top-recommendation-section). Placement drift gets its own section, one row per finding: the files, the convention row it breaks (quoted), and the move that restores it. When a flat dump is also a shallow module, list it in both places and note on each entry that the two findings share one cause.

Name things by the concepts in `CONTEXT.md`: "the Order intake module", not "the FooBarHandler".

Surface a candidate that contradicts an ADR only when its friction warrants reopening the ADR, and flag it in the card: _"contradicts ADR-0007 — but worth reopening because…"_. Omit theoretical refactors an ADR forbids.

Propose no interfaces yet. Once the file is written, ask the user: "Which of these would you like to explore?"

### 3. Grilling loop

For the chosen candidate, run the [grilling](grilling.md) method over constraints, dependencies, the deepened module's shape, what sits behind the seam, and which tests survive. As decisions crystallize, run the [domain-modeling](domain-modeling.md) method:

- **A deepened module is named after a concept missing from `CONTEXT.md`:** add the term, creating the file if needed.
- **A fuzzy term sharpens:** update `CONTEXT.md` on the spot.
- **The user rejects the candidate with a load-bearing reason:** offer _"Want me to record this as an ADR so future architecture reviews don't re-suggest it?"_ only when a future explorer would need that reason. Skip ephemeral reasons ("not worth it right now") and self-evident ones.
- **The user wants alternative interfaces for the deepened module:** run the [design-it-twice](codebase-design-deepening.md#design-it-twice) parallel sub-agent pattern.
