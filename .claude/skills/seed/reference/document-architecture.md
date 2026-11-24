# Document Architecture

Write the context, goals and trade-offs the code cannot show. Cut any sentence that neither speeds ramp-up nor informs a decision.

## Step 1: Decide if it's worth writing

An architecture that still churns weekly waits, whatever else holds. Past the prototype stage, write the document when at least one of these holds:

- A new engineer needs more than a day of reading code and asking around to see how the major pieces fit together, and why.
- Meaningfully different audiences (engineers, new hires, security/compliance, leadership) need to understand the system.
- Non-obvious trade-offs or past decisions live only in people's heads or old chat threads.

When none holds, say so: a good README may suffice.

## Step 2: Scope it

- One system gets one document. Resolve its destination, and the creation rule for a missing file, with [Architecture document](../docs/architecture-document.md#the-architecture-document).
- A multi-context repo (`CONTEXT-MAP.md` at the root, see [domain-modeling](domain-modeling.md#single-vs-multi-context-repos)) gets one root overview that links each context. A context gets its own document only when its architecture is genuinely independent: own deployment, own datastore, and own team.
- Serve each stakeholder through the template's reading-path note, never a separate document.

## Step 3: Gather facts, don't invent them

- Map entry points, major components and services, external dependencies and integrations, data flow, and deployment and runtime topology with the Explore agent, or by reading directly in a small project.
- Link `CONTEXT.md` for domain terms and the ADRs for decisions, each resolved per [Architecture sources](../docs/architecture-document.md), when they exist; never restate them. Fold a nested `AGENTS.md` or `CLAUDE.md`'s folder rule into Structural Conventions by linking it.
- Fold an existing README architecture section into the document and trim the README to a link.
- Map how each area groups its files and where a folder has grown flat. This becomes Structural Conventions, which `seed.mjs check-structure` (configured under `structure` in `.seed/config.json`) and the Batch review hold placement to.
- Ask the user only what code cannot reveal: why an alternative lost, what is out of scope, what hurts today, where the architecture is headed.

## Step 4: Draft using the template

Fill the [template](#architecturemd-template) below.

- Keep it readable in 15–30 minutes; the [sizing guide](#sizing-guide) sets the length. Move a ballooning section to an ADR or a linked doc.
- Draw one small diagram per view (system context, then components) instead of prose about connections. Mermaid works.
- Write each decision as a trade-off: what was chosen, what else was considered, and why (see the [ADR format](domain-modeling.md#adr-format)).
- Delete a section that does not apply rather than filling it.

## Step 5: Review before calling it done

- [ ] Fits one sitting
- [ ] Every diagram has a one-line caption naming what it shows and its scope
- [ ] Key Decisions links existing ADRs instead of re-narrating them
- [ ] Domain terms match `CONTEXT.md`, where it exists
- [ ] Non-goals are stated
- [ ] Structural Conventions says how each area groups its files and when a folder must split, and points at `structure` in `.seed/config.json` for the numbers
- [ ] Nothing restates what the code already shows
- [ ] The reading-path note tells each stakeholder what to skip

## Maintenance

Update the document when a major decision changes or a component is added or removed. Link it from the README.

## ARCHITECTURE.md template

Copy the structure below into the resolved destination. Delete sections that do not apply, and remove each HTML comment once its section is filled.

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
Don't restate the numbers: the entry limit per folder and the exempt folders live under
`structure` in .seed/config.json, and `seed.mjs check-structure` warns
when a branch takes a folder past its limit. Link that file here; name why each exemption exists.
State that a split resolves a structural warning; reformatting and an exemption the user
did not ask for never do.
-->

| Area               | Holds           | Grouped by            | When it grows                                         |
| ------------------ | --------------- | --------------------- | ----------------------------------------------------- |
| e.g. `src/orders/` | Order lifecycle | One file per use case | Over the limit, split into `commands/` and `queries/` |

## Key Decisions

<!--
The handful of decisions that would confuse a newcomer if left unexplained, or that
were genuinely contested. One row per decision. If the project keeps ADRs, link the ADR
instead of repeating its reasoning — this table is an index, not a duplicate.
-->

| Decision                         | Why                                  | Alternatives considered | Reference                                          |
| -------------------------------- | ------------------------------------ | ----------------------- | -------------------------------------------------- |
| e.g. Event-sourced order history | Needed full audit trail for disputes | CRUD + audit log table  | ADR-0001 (`<ADR directory>/0001-event-sourced-orders.md`) |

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

A document that keeps overflowing its budget splits: a decision moves to an ADR, a component's internals to a linked doc.
