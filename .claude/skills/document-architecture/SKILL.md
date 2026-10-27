---
name: document-architecture
description: Creates or updates a single, lightweight architecture overview (ARCHITECTURE.md) that captures a system's context, goals/non-goals, key design trade-offs, and cross-cutting concerns — distilled from Google's design-doc philosophy and lightweight frameworks like C4 and arc42. Links out to any existing CONTEXT.md glossary or docs/adr/ decision records instead of duplicating them. Use when the user wants to document a project's architecture, onboard new engineers, write an ARCHITECTURE.md or design doc, create a system overview, or explain a system to different stakeholders (engineers, new hires, leadership, security/compliance) without producing a pile of documents.
---

# Document Architecture

## Philosophy

Borrow from Google's design docs: emphasize context, goals, and trade-offs — the "why" — over exhaustive "what," which is already in the code and rots fast. One living document beats a folder of stale ones. If a sentence doesn't help someone ramp up faster or make a better decision, cut it.

## Step 1: Decide if it's worth writing

Don't write architecture docs for their own sake. Check:

- Would a new engineer need more than a day of reading code and asking around to understand how the major pieces fit together, and why?
- Do meaningfully different audiences (engineers, new hires, security/compliance, leadership) need to understand this system, such that one shared doc beats tribal knowledge?
- Do non-obvious trade-offs or historical decisions currently live only in people's heads or old chat threads?
- Is the system past the prototype stage — stable enough to be worth describing? (If the architecture is still churning weekly, wait.)

If none of these hold, say so — a good README may already be enough.

## Step 2: Scope it

- One system = one doc. Default to a single `docs/ARCHITECTURE.md` at the repo root.
- Multi-context repos (a `CONTEXT-MAP.md` at the root, per the [grill-with-docs](../grill-with-docs/SKILL.md) convention): write one root-level overview that names and links each context's concerns. Only give a context its own architecture doc if its architecture is genuinely independent (own deployment, own datastore, own team).
- Don't create separate documents per stakeholder — use a reading-path note inside the one doc instead (see template).

## Step 3: Gather facts, don't invent them

- Use the Explore agent (or read directly for a small project) to map: entry points, major components/services, external dependencies and integrations, data flow, deployment/runtime topology.
- Reuse, don't duplicate:
  - If `CONTEXT.md` exists, it owns the domain glossary — link it, don't redefine terms.
  - If `docs/adr/` exists, it owns individual decisions — link the relevant ADRs from "Key Decisions" instead of re-explaining them in full.
  - If the README already has an architecture section, fold it into the new doc and trim the README to a link — don't maintain the same facts in two places.
- Map the structural conventions the code already follows: how each area groups its files, and where a folder has grown flat. These become the Structural Conventions section — the rules the structural check (`npm run seed:check-structure`, configured in `.claude/skills/seed/scripts/gate/structure-config.mjs`) and the Batch review hold placement to.
- Ask the user directly only for what code can't reveal: why a rejected alternative was rejected, what's deliberately out of scope, what's painful today, where the architecture is headed.

## Step 4: Draft using the template

See [TEMPLATE.md](TEMPLATE.md) for the full section-by-section structure: a C4-inspired context/component diagram, an arc42-style cross-cutting-concerns list, and the design-doc emphasis on goals, non-goals, and trade-offs over alternatives.

- Keep it short: aim for something a new hire reads in 15–30 minutes (roughly 2–6 printed pages). A ballooning section is a sign it belongs in its own ADR or linked doc, not more prose in the overview.
- Prefer one small diagram per view (system context, then components) over a paragraph of prose describing connections. Mermaid diagrams in the markdown file are fine.
- Write decisions as trade-offs, not verdicts: what was chosen, what else was considered, and why — the same discipline as an ADR (see [ADR-FORMAT.md](../grill-with-docs/ADR-FORMAT.md) if this project uses them).
- Skip sections that don't apply rather than filling them with filler ("N/A" is fine, but prefer deleting the section).

## Step 5: Review before calling it done

- [ ] Fits comfortably in one sitting — split out to an ADR or linked doc rather than padding
- [ ] Every diagram has a one-line caption explaining what it shows and its scope
- [ ] "Key Decisions" links to ADRs rather than re-narrating them, where ADRs exist
- [ ] Domain terms match `CONTEXT.md`, where it exists
- [ ] Non-goals are stated, not just goals
- [ ] Structural Conventions says how each area groups its files and when a folder must split, and points at `structure` in `.seed/config.json` for the numbers instead of restating them
- [ ] Nothing here just restates what's already obvious from reading the code
- [ ] The reading-path note at the top tells different stakeholders what they can skip

## Maintenance

Treat this as a living document, not a snapshot: update it when a major decision changes or a component is added/removed, rather than letting it fossilize. Link it from the README so it's the first thing a new engineer finds.
