# Domain Modeling

Build and sharpen the project's domain model while you design: challenge terms, invent edge-case scenarios, and write the glossary and decisions down the moment they settle. Reading `CONTEXT.md` for vocabulary is not this method; this method changes the model.

## File structure

The single- and multi-context layouts are in [domain](../docs/domain.md). Create files only when you have something to write: `CONTEXT.md` when the first term resolves, the ADR directory when the first ADR is needed.

## During the session

- **Challenge against the glossary.** When the user's term conflicts with `CONTEXT.md`, say so at once: "Your glossary defines 'cancellation' as X, but you seem to mean Y — which is it?"
- **Sharpen fuzzy language.** For a vague or overloaded term, propose a precise canonical one: "You're saying 'account' — do you mean the Customer or the User?"
- **Discuss concrete scenarios.** Stress-test domain relationships with invented edge cases that force the user to state the boundaries between concepts.
- **Cross-reference with code.** When the user states how something works, check the code; surface a contradiction: "Your code cancels entire Orders, but you just said partial cancellation is possible — which is right?"
- **Update `CONTEXT.md` inline.** Write each resolved term as it resolves, never in a batch, in the [CONTEXT.md format](#contextmd-format). `CONTEXT.md` is a glossary and nothing else: no implementation details, spec, notes or implementation decisions.
- **Offer ADRs sparingly**, only when [all three criteria](#when-to-offer-an-adr) hold, in the [ADR format](#adr-format).

## CONTEXT.md Format

### Structure

```md
# {Context Name}

{One or two sentence description of what this context is and why it exists.}

## Language

**Order**:
{A one or two sentence description of the term}
_Avoid_: Purchase, transaction

**Invoice**:
A request for payment sent to a customer after delivery.
_Avoid_: Bill, payment request

**Customer**:
A person or organization that places orders.
_Avoid_: Client, buyer, account

## Relationships

- An **Order** produces one or more **Invoices**
- An **Invoice** belongs to exactly one **Customer**

## Flagged ambiguities

- "account" was used to mean both **Customer** and **User** — resolved: these are distinct concepts.
```

### Rules

- **Be opinionated.** Of several words for one concept, pick the best and list the others under `_Avoid_`.
- **Show relationships** with bold term names and cardinality where obvious.
- **Flag conflicts** under "Flagged ambiguities", each with its resolution.
- **Keep definitions tight**: one or two sentences saying what the term IS, not what it does.
- **Include only terms specific to this context.** General programming concepts (timeouts, error types, utility patterns) stay out, however much the project uses them.
- **Group terms under subheadings** when natural clusters emerge; one cohesive area stays a flat list.

### Single vs multi-context repos

**Single context (most repos):** one `CONTEXT.md` at the repo root.

**Multiple contexts:** a `CONTEXT-MAP.md` at the repo root lists the contexts, where they live, and how they relate:

```md
# Context Map

## Contexts

- [Ordering](./src/ordering/CONTEXT.md) — receives and tracks customer orders
- [Billing](./src/billing/CONTEXT.md) — generates invoices and processes payments
- [Fulfillment](./src/fulfillment/CONTEXT.md) — manages warehouse picking and shipping

## Relationships

- **Ordering → Fulfillment**: Ordering emits `OrderPlaced` events; Fulfillment consumes them to start picking
- **Fulfillment → Billing**: Fulfillment emits `ShipmentDispatched` events; Billing consumes them to generate invoices
- **Ordering ↔ Billing**: Shared types for `CustomerId` and `Money`
```

Which applies: a `CONTEXT-MAP.md` means multiple contexts, read it to find them; a root `CONTEXT.md` alone means a single context; neither means create a root `CONTEXT.md` when the first term resolves. With multiple contexts, infer which one the topic belongs to, and ask when unclear.

## ADR Format

ADRs live in the ADR directory, resolved per [Architecture sources](../docs/architecture-document.md#the-adr-directory), numbered sequentially (`0001-slug.md`, `0002-slug.md`): scan for the highest number and add one. Create the directory with the first ADR.

```md
# {Short title of the decision}

{1-3 sentences: what's the context, what did we decide, and why.}
```

One paragraph is enough; the value is recording _that_ a decision was made and _why_. Add these only when they earn their place:

- **Status** frontmatter (`proposed | accepted | deprecated | superseded by ADR-NNNN`), when decisions get revisited
- **Considered Options**, when the rejected alternatives are worth remembering
- **Consequences**, when downstream effects are non-obvious

### When to offer an ADR

All three must hold; skip the ADR otherwise:

1. **Hard to reverse**: changing your mind later costs something meaningful.
2. **Surprising without context**: a future reader will wonder "why did they do it this way?"
3. **The result of a real trade-off**: there were genuine alternatives and you picked one for specific reasons.

What qualifies:

- **Architectural shape.** "The write model is event-sourced, the read model is projected into Postgres."
- **Integration patterns between contexts.** "Ordering and Billing communicate via domain events, not synchronous HTTP."
- **Technology choices that carry lock-in**: database, message bus, auth provider, deployment target; only the ones that would take a quarter to swap out.
- **Boundary and scope decisions.** "Customer data is owned by the Customer context; others reference it by ID only." The explicit no-s count as much as the yes-s.
- **Deliberate deviations from the obvious path.** "Manual SQL instead of an ORM because X": anything a reasonable reader would assume the opposite of.
- **Constraints not visible in the code.** "No AWS, for compliance." "Responses under 200ms, per the partner API contract."
- **Non-obvious rejected alternatives.** REST picked over GraphQL for subtle reasons gets recorded, or someone proposes GraphQL again in six months.
