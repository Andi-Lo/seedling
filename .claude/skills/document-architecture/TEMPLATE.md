# ARCHITECTURE.md template

Copy the structure below into `docs/ARCHITECTURE.md` (or `ARCHITECTURE.md` at the repo root, whichever convention the project already uses) and fill it in. Delete any section that doesn't apply — an absent section is better than a filler one. HTML comments show what each section is for; remove them once filled in.

```markdown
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
Don't restate the numbers: the file limit per folder and the exempt folders live in
.claude/skills/seed/scripts/gate/structure-config.mjs, and `npm run seed:check-structure` warns
when a branch crosses them. Link that file here; name why each exemption exists.
-->

| Area | Holds | Grouped by | When it grows |
|---|---|---|---|
| e.g. `src/orders/` | Order lifecycle | One file per use case | Over the limit, split into `commands/` and `queries/` |

## Key Decisions

<!--
The handful of decisions that would confuse a newcomer if left unexplained, or that
were genuinely contested. One row per decision. If docs/adr/ exists, link the ADR
instead of repeating its reasoning — this table is an index, not a duplicate.
-->

| Decision | Why | Alternatives considered | Reference |
|---|---|---|---|
| e.g. Event-sourced order history | Needed full audit trail for disputes | CRUD + audit log table | ADR-0001 (`docs/adr/0001-event-sourced-orders.md`) |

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
```

## Sizing guide

| Scope | Length |
|---|---|
| Whole system / product | 2–6 pages |
| Single service in a larger system | 1–3 pages |
| Incremental change to an existing architecture | Add a row to Key Decisions, or a short ADR — don't rewrite the overview |

Consistently overflowing these budgets is a signal to split — extract a decision into an ADR or a component's internals into its own linked doc — rather than letting the overview itself grow without bound.
