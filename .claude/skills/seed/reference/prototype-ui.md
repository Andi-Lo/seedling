# UI Prototype

Generate **several radically different UI variations** on a single route, switchable from a floating bottom bar. The user flips between them in the browser, picks one (or takes parts of several), and the rest are thrown away.

A question about logic or state, not looks, belongs in [Logic Prototype](prototype-logic.md).

## When this is the right shape

- "What should this page look like?"
- "I want to see a few options for this dashboard before committing."
- "Try a different layout for the settings screen."

## Two sub-shapes — strongly prefer sub-shape A

Variants are judged best against the rest of the app: real header, sidebar, data and density. On an empty route every variant looks fine.

### Sub-shape A — adjustment to an existing page (preferred)

Render the variants **on the existing route**, gated by a `?variant=` URL search param. Data fetching, params and auth stay; only the rendering swaps. Something with no page yet that would naturally live inside one (a new dashboard section, a settings card, a step in a flow) is still sub-shape A: mount the variants inside the host page.

### Sub-shape B — a new page (last resort)

Only when nothing existing could host it: an entirely new top-level surface, or a flow that embeds nowhere sensible. Check first that no existing page could take it. Create a **throwaway route** following the project's routing convention, named so it is obviously a prototype (`prototype` in the path or filename), with the same `?variant=` pattern.

Both sub-shapes use the same floating bottom bar.

## Process

### 1. State the question and pick N

Default to **3 variants**, at most 5. Write the plan in one line, in the prototype's location or a top-of-file comment:

> "Three variants of the settings page, switchable via `?variant=`, on the existing `/settings` route."

### 2. Generate radically different variants

Each variant serves the page's purpose with the data it has, uses the project's component library or styling system, and exports a clear component name (`VariantA`, `VariantB`, `VariantC`).

Variants must be **structurally different**: layout, information hierarchy, primary affordance; not colours. If two drafts come out too similar, redo one with explicit guidance such as "do not use a card grid".

### 3. Wire them together

One switcher component on the route:

```tsx
// pseudo-code — adapt to the project's framework
const variant = searchParams.get('variant') ?? 'A';
return (
  <>
    {variant === 'A' && <VariantA {...data} />}
    {variant === 'B' && <VariantB {...data} />}
    {variant === 'C' && <VariantC {...data} />}
    <PrototypeSwitcher variants={['A', 'B', 'C']} current={variant} />
  </>
);
```

Sub-shape A keeps all existing data fetching above the switcher; only the rendered subtree changes. Sub-shape B's throwaway route `prototype/<name>` mounts the same switcher.

### 4. Build the floating switcher

A small fixed bar at the bottom centre, in one shared component wherever the project keeps shared UI:

- **Left arrow** and **right arrow** cycle to the previous and next variant, wrapping around.
- **Variant label** shows the current key and the variant's exported name, if any: `B — Sidebar layout`.

Behaviour:

- An arrow click updates the URL search param through the framework's router (`router.replace` on Next, `navigate` on React Router), so the variant is shareable and survives a reload.
- The `←` and `→` keys also cycle, except while an `<input>`, `<textarea>` or `[contenteditable]` has focus.
- It looks distinct from the page (high-contrast pill, subtle shadow), so nobody mistakes it for part of the design.
- It is hidden in production builds: gate on `process.env.NODE_ENV !== 'production'` or equivalent.

### 5. Hand it over

Give the URL and the `?variant=` keys. The useful feedback is usually "the header from B with the sidebar from C": that is the design.

### 6. Capture the answer and clean up

Record the winning variant and why, then capture the prototype per [rule 6](prototype.md#rules-that-apply-to-both): the full set of variants goes to the throwaway branch, and main keeps only the folded-in winner.

- **Sub-shape A**: fold the winner into the existing page; drop the losing variants and the switcher from main.
- **Sub-shape B**: promote the winner to a real route; drop the throwaway route and the switcher from main.

## Anti-patterns

- **Variants that differ only in colour or copy.** Real variants disagree about structure.
- **Sharing too much code between variants.** A shared `<Header>` is fine; a shared `<Layout>` is not, since each variant must be free to throw out the layout.
- **Wiring variants to real mutations.** Stay read-only, or point a mutating variant at a stub.
- **Promoting the prototype directly to production.** Variant code has no tests and minimal error handling; rewrite it properly when you fold it in.
