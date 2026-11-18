# Deepening and Design It Twice

Both sections use the [Glossary](codebase-design.md#glossary)'s terms.

## Deepening

### Dependency categories

Classify a deepening candidate's dependencies: the category decides how the deepened module is tested across its seam.

#### 1. In-process

Pure computation, in-memory state, no I/O. Always deepenable: merge the modules and test through the new interface directly, with no adapter.

#### 2. Local-substitutable

Dependencies with local test stand-ins (PGLite for Postgres, an in-memory filesystem). Deepenable if the stand-in exists; the test suite runs the deepened module against it. The seam stays internal, with no port at the module's external interface.

#### 3. Remote but owned (Ports & Adapters)

Your own services across a network boundary (microservices, internal APIs). Define a **port** (interface) at the seam: the deep module owns the logic and takes the transport as an injected **adapter**, in-memory in tests and HTTP, gRPC or queue in production. Recommend it as: "Define a port at the seam, with an HTTP adapter for production and an in-memory adapter for tests, so the logic sits in one deep module though it is deployed across a network."

#### 4. True external (Mock)

Third-party services you don't control (Stripe, Twilio). The deepened module takes the dependency as an injected port; tests provide a mock adapter.

### Testing strategy: replace, don't layer

- Write new tests at the deepened module's interface, then delete the old unit tests on the shallow modules.
- Assert on observable outcomes through the interface, never on internal state.
- Test behaviour, not implementation, so tests survive internal refactors. A test that must change with the implementation is testing past the interface.

## Design It Twice

Run this parallel sub-agent pattern when the user wants alternative interfaces for a chosen deepening candidate.

### Process

#### 1. Frame the problem space

Write the user an explanation of the candidate's problem space: the constraints any new interface must satisfy, the dependencies it relies on and their [category](#deepening), and a rough code sketch that makes the constraints concrete without proposing a design. Show it and go straight on to step 2; the user reads while the sub-agents work.

#### 2. Spawn sub-agents

Spawn 3+ sub-agents in parallel, each producing a **radically different** interface for the deepened module. Give each its own technical brief, separate from the step 1 explanation: file paths, coupling details, the dependency category, what sits behind the seam, and the [Glossary](codebase-design.md#glossary) and `CONTEXT.md` vocabulary to name things by. Give each a different design constraint:

- Agent 1: "Minimize the interface — aim for 1–3 entry points max. Maximise leverage per entry point."
- Agent 2: "Maximise flexibility — support many use cases and extension."
- Agent 3: "Optimise for the most common caller — make the default case trivial."
- Agent 4 (if applicable): "Design around ports & adapters for cross-seam dependencies."

Each sub-agent outputs:

1. Interface (types, methods, params — plus invariants, ordering, error modes)
2. Usage example showing how callers use it
3. What the implementation hides behind the seam
4. Dependency strategy and adapters (see [Deepening](#deepening))
5. Trade-offs — where leverage is high, where it's thin

#### 3. Present and compare

Present the designs one at a time, then compare them in prose by **depth** (leverage at the interface), **locality** (where change concentrates), and **seam placement**. Recommend the strongest design, or a hybrid where elements combine well, and say why. Be opinionated: the user wants a strong read, not a menu.
