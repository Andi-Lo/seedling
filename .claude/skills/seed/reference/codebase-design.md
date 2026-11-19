# Codebase Design

Design **deep modules**: a lot of behaviour behind a small interface, placed at a clean seam, testable through that interface. Apply this language and these principles wherever you design or restructure code.

## Glossary

Use these terms exactly, never the words listed under _Avoid_.

**Module** — anything with an interface and an implementation, at any scale: a function, class, package, or tier-spanning slice. A module has exactly one interface. _Avoid_: unit, component, service.

**Interface** — everything a caller must know to use the module correctly: the type signature, plus invariants, ordering constraints, error modes, required configuration, and performance characteristics. _Avoid_: API, signature, the TypeScript `interface` keyword, a class's public methods (all name only part of the surface).

**Implementation** — the module's body of code, its substance; distinct from **Adapter**, which names its role. A Postgres repo is a small adapter with a large implementation; an in-memory fake is a large adapter with a small implementation. Say "adapter" when the seam is the topic, "implementation" otherwise.

**Depth** — leverage at the interface: the behaviour a caller or test can exercise per unit of interface it must learn. A module is **deep** when a large amount of behaviour sits behind a small interface, **shallow** when the interface is nearly as complex as the implementation. Depth is not a ratio of implementation lines to interface lines; that ratio rewards padding.

**Seam** _(Michael Feathers)_ — a place where you can alter behaviour without editing in that place; the location of a module's interface. Where to put the seam is a design decision separate from what goes behind it. _Avoid_: boundary (overloaded with DDD's bounded context).

**Adapter** — a concrete thing that satisfies an interface at a seam. The word names a role, the slot it fills, not what it contains.

**Leverage** — what callers get from depth: more capability per unit of interface learned. One implementation pays back across N call sites and M tests.

**Locality** — what maintainers get from depth: change, bugs, knowledge, and verification concentrate in one place instead of spreading across callers. Fix once, fixed everywhere.

## Principles

- **Depth is a property of the interface, not the implementation.** A deep module can be built from small, mockable, swappable parts that stay out of its interface. Its **internal seams**, private to the implementation and used by its own tests, differ from the **external seam** at its interface. Keep an internal seam out of the interface even when tests use it.
- **The deletion test.** Imagine deleting the module. If complexity vanishes, it was a pass-through. If complexity reappears across N callers, it earns its keep.
- **The interface is the test surface.** Callers and tests cross the same seam. A test that must reach past the interface signals a module of the wrong shape.
- **One adapter means a hypothetical seam; two adapters mean a real one.** Introduce a seam only where something varies across it.
- **Shrink the interface.** When designing one, ask whether you can cut methods, simplify parameters, or hide more complexity inside.

## Designing for testability

1. **Accept dependencies; don't create them.** `processOrder(order, paymentGateway)` tests easily; a `processOrder(order)` that calls `new StripeGateway()` does not.
2. **Return results; don't produce side effects.** `calculateDiscount(cart): Discount` tests easily; an `applyDiscount(cart): void` that mutates `cart.total` does not.
3. **Keep the surface small.** Fewer methods need fewer tests; fewer parameters need simpler setup.

## Going deeper

- **Deepening a cluster given its dependencies:** [Deepening](codebase-design-deepening.md#deepening) covers dependency categories and replace-don't-layer testing.
- **Exploring alternative interfaces:** [Design It Twice](codebase-design-deepening.md#design-it-twice) has parallel sub-agents design the interface in radically different ways, then compares them on depth, locality, and seam placement.
