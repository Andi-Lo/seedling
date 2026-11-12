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

- One system = one doc. Resolve its destination using [Architecture document](../docs/architecture-document.md), including the creation rule when the file does not exist.
- Multi-context repos (a `CONTEXT-MAP.md` at the root, per the [domain-modeling](domain-modeling.md#single-vs-multi-context-repos) convention): write one root-level overview that names and links each context's concerns. Only give a context its own architecture doc if its architecture is genuinely independent (own deployment, own datastore, own team).
- Don't create separate documents per stakeholder — use a reading-path note inside the one doc instead (see template).

## Step 3: Gather facts, don't invent them

- Use the Explore agent (or read directly for a small project) to map: entry points, major components/services, external dependencies and integrations, data flow, deployment/runtime topology.
- Reuse, don't duplicate:
  - If `CONTEXT.md` exists, it owns the domain glossary — link it, don't redefine terms.
  - If `docs/adr/` exists, it owns individual decisions — link the relevant ADRs from "Key Decisions" instead of re-explaining them in full.
  - If the README already has an architecture section, fold it into the new doc and trim the README to a link — don't maintain the same facts in two places.
- Map the structural conventions the code already follows: how each area groups its files, and where a folder has grown flat. These become the Structural Conventions section — the rules the structural check (`seed.mjs check-structure`, configured under `structure` in `.seed/config.json`) and the Batch review hold placement to.
- Ask the user directly only for what code can't reveal: why a rejected alternative was rejected, what's deliberately out of scope, what's painful today, where the architecture is headed.

## Step 4: Draft using the template

See the [ARCHITECTURE.md template](#architecturemd-template) below for the full section-by-section structure: a C4-inspired context/component diagram, an arc42-style cross-cutting-concerns list, and the design-doc emphasis on goals, non-goals, and trade-offs over alternatives.

- Keep it short: aim for something a new hire reads in 15–30 minutes (roughly 2–6 printed pages). A ballooning section is a sign it belongs in its own ADR or linked doc, not more prose in the overview.
- Prefer one small diagram per view (system context, then components) over a paragraph of prose describing connections. Mermaid diagrams in the markdown file are fine.
- Write decisions as trade-offs, not verdicts: what was chosen, what else was considered, and why — the same discipline as an ADR (see the [ADR format](domain-modeling.md#adr-format) if this project uses them).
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

## ARCHITECTURE.md template

Copy the structure below into the resolved architecture document destination and fill it in. Delete any section that doesn't apply — an absent section is better than a filler one. HTML comments show what each section is for; remove them once filled in.

````text
# Architecture Overview: <System name>

> **New to the team?** Read Context, Goals, and Overview.
> **Reviewing a design change?** Also read Key Decisions.
> **Security/compliance/audit?** Jump to Cross-Cutting Concerns.

_Last reviewed: <date>_

## Context and Scope

<!--
Objective background only — assume the reader is smart but unfamiliar.
One short paragraph: what this system is, what it's part of, who/what it talks to.
If a domain glossary exists (CONTEXT.md), link it instead of redefining terms here.
Optional: a system-context diagram (this system + the external actors/systems around it).
-->

## Goals and Non-Goals

<!--
Goals: bullets, what this system is trying to achieve.
Non-goals: things that could reasonably be goals but were deliberately excluded, and why.
This is often the single most useful section for a newcomer — don't skip it.
-->

**Goals**
-

**Non-goals**
-

## Architecture Overview

<!--
One diagram at "component" level: the major building blocks and how they talk to
each other (sync/async, protocol, direction). Mermaid is fine, e.g.:

```mermaid
flowchart LR
    Client --> API[API service]

    API --> DB[(Postgres)]
    API --> Queue[[Job queue]]
    Queue --> Worker
```

Follow with one short paragraph per block: its responsibility, not its implementation
detail. If a block's internals need explaining, that's a candidate for its own doc —
link it, don't inline it here.
-->

## Structural Conventions

<!--
The written rules for where code goes, so placement is checked against something.
For each area of the codebase (a top-level folder, or a major subfolder):
  - what it holds and how its files are grouped (by feature, by kind, by layer);
  - when a folder has grown enough that it must group its files by sub-concern,
    and how those sub-folders are named.
Don't restate the numbers: the file limit per folder and the exempt folders live under
`structure` in .seed/config.json, and `seed.mjs check-structure` warns
when a branch crosses them. Link that file here; name why each exemption exists.
-->

| Area               | Holds           | Grouped by            | When it grows                                         |
| ------------------ | --------------- | --------------------- | ----------------------------------------------------- |
| e.g. `src/orders/` | Order lifecycle | One file per use case | Over the limit, split into `commands/` and `queries/` |

## Key Decisions

<!--
The handful of decisions that would confuse a newcomer if left unexplained, or that
were genuinely contested. One row per decision. If docs/adr/ exists, link the ADR
instead of repeating its reasoning — this table is an index, not a duplicate.
-->

| Decision                         | Why                                  | Alternatives considered | Reference                                          |
| -------------------------------- | ------------------------------------ | ----------------------- | -------------------------------------------------- |
| e.g. Event-sourced order history | Needed full audit trail for disputes | CRUD + audit log table  | ADR-0001 (`docs/adr/0001-event-sourced-orders.md`) |

## Cross-Cutting Concerns

<!--
arc42-style: one or two sentences each, only for what actually applies. Common ones:
-->

- **Auth/authz:**
- **Data & storage:**
- **Observability (logs/metrics/traces):**
- **Deployment & runtime:**
- **Security/compliance:**

## Known Limitations / Open Questions

<!--
Optional. Naming what's unresolved is more useful to a reader than staying silent
about it — but don't manufacture content here if there's nothing worth flagging.
-->

````

### Sizing guide

| Scope                                          | Length                                                                  |
| ---------------------------------------------- | ----------------------------------------------------------------------- |
| Whole system / product                         | 2–6 pages                                                               |
| Single service in a larger system              | 1–3 pages                                                               |
| Incremental change to an existing architecture | Add a row to Key Decisions, or a short ADR — don't rewrite the overview |

Consistently overflowing these budgets is a signal to split — extract a decision into an ADR or a component's internals into its own linked doc — rather than letting the overview itself grow without bound.
