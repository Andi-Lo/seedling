# Out-of-Scope Knowledge Base

The `.out-of-scope/` directory records rejected feature requests: why each was rejected, so a new request matching one surfaces the earlier decision instead of re-litigating it.

## File format

Write one file per **concept**, not per Issue; every Issue requesting that concept goes in the same file. Name it with a short kebab-case concept name that tells a reader browsing the directory what was rejected: `dark-mode.md`, `plugin-system.md`, `graphql-api.md`.

Write it like a short design document, not a database entry: paragraphs, code samples, and examples that make the reasoning clear to a first-time reader.

````markdown
# Dark Mode

This project does not support dark mode or user-facing theming.

## Why this is out of scope

The rendering pipeline assumes a single color palette defined in
`ThemeConfig`. Supporting multiple themes would require:

- A theme context provider wrapping the entire component tree
- Per-component theme-aware style resolution
- A persistence layer for user theme preferences

This is a significant architectural change that doesn't align with the
project's focus on content authoring. Theming is a concern for downstream
consumers who embed or redistribute the output.

```ts
// The current ThemeConfig interface is not designed for runtime switching:
interface ThemeConfig {
  colors: ColorPalette; // single palette, resolved at build time
  fonts: FontStack;
}
```

## Prior requests

- #42 — "Add dark mode support"
- #87 — "Night theme for accessibility"
- #134 — "Dark theme option"
````

### Writing the reason

Give the substantive why, never "we don't want this": project scope or philosophy, a technical constraint, or a strategic decision ("We chose A over B because..."). Make the reason durable. A temporary circumstance ("we're too busy right now") makes a deferral, not a rejection.

## When to check `.out-of-scope/`

Triage reads every `.out-of-scope/` file while gathering context. Match a new Issue by concept, not keyword: "night theme" matches `dark-mode.md`. On a match, ask the maintainer: "This is similar to `.out-of-scope/dark-mode.md` — we rejected this before because [reason]. Do you still feel the same way?"

The maintainer may:

- **Confirm** — add the new Issue to the file's "Prior requests" list, then close it.
- **Reconsider** — delete or update the file, and the new Issue proceeds through normal triage. Leave the old Issues closed.
- **Disagree** — the requests are related but distinct; proceed with normal triage.

## When to write to `.out-of-scope/`

Only when the maintainer rejects an **enhancement** (not a bug) as `wontfix`. An Issue closed as `wontfix` because it is **already implemented** never goes here; its closing comment points to where the feature lives.

1. Check whether a matching `.out-of-scope/` file exists.
2. If it does, append the new Issue to its "Prior requests" list.
3. If not, create a file with the concept name, decision, reason, and first prior request.
4. Close the Issue with `seed.mjs close <issue path> --status wontfix --note-file <path>`, the note explaining the decision and naming the `.out-of-scope/` file.
