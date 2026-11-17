# HTML Report Format

## Scaffold

```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <title>Architecture review — {{repo name}}</title>
    <script src="https://cdn.tailwindcss.com"></script>
    <script type="module">
      import mermaid from 'https://cdn.jsdelivr.net/npm/mermaid@11/dist/mermaid.esm.min.mjs';
      mermaid.initialize({ startOnLoad: true, theme: 'neutral', securityLevel: 'loose' });
    </script>
    <style>
      /* small custom layer for things Tailwind doesn't cover cleanly:
         dashed seam lines, hand-drawn-feeling arrow heads, etc. */
      .seam {
        stroke-dasharray: 4 4;
      }
      .leak {
        stroke: #dc2626;
      }
      .deep {
        background: linear-gradient(135deg, #0f172a, #1e293b);
      }
    </style>
  </head>
  <body class="bg-stone-50 font-sans text-slate-900">
    <main class="mx-auto max-w-5xl space-y-12 px-6 py-12">
      <header>...</header>
      <section id="candidates" class="space-y-10">...</section>
      <section id="top-recommendation">...</section>
    </main>
  </body>
</html>
```

## Header

Repo name, date, and a compact legend: solid box = module, dashed line = seam, red arrow = leakage, thick dark box = deep module. No introduction paragraph.

## Candidate card

Each candidate is one `<article>`:

- **Title**: short, names the deepening (e.g. "Collapse the Order intake pipeline").
- **Badge row**: recommendation strength (`Strong` = emerald, `Worth exploring` = amber, `Speculative` = slate), plus a tag for the dependency category (`in-process`, `local-substitutable`, `ports & adapters`, `mock`).
- **Files**: monospaced list, `font-mono text-sm`.
- **Before / After diagram**: the centrepiece, two columns side by side.
- **Problem**: one sentence on what hurts.
- **Solution**: one sentence on what changes.
- **Wins**: bullets of ≤6 words naming the gain in glossary terms, e.g. _"locality: bugs concentrate in one module"_, _"leverage: one interface, N call sites"_. Never "easier to maintain" or "cleaner code".
- **ADR callout** (if applicable): one line in an amber-tinted box.

No explanatory paragraphs. If a diagram needs one, redraw the diagram.

## Diagram patterns

Pick the pattern that fits each candidate, and vary them: an all-Mermaid report looks generic.

### Mermaid graph

For dependencies and call flow: a `flowchart` or `graph` in a Tailwind-styled card, with `classDef` colouring leakage edges red and the deep module dark. A sequence diagram suits "before: 6 round-trips; after: 1."

```html
<div class="rounded-lg border border-slate-200 bg-white p-4">
  <pre class="mermaid">
    flowchart LR
      A[OrderHandler] --> B[OrderValidator]
      B --> C[OrderRepo]
      C -.leak.-> D[PricingClient]
      classDef leak stroke:#dc2626,stroke-width:2px;
      class C,D leak
  </pre>
</div>
```

### Hand-built boxes-and-arrows

Bordered `<div>` modules, with inline SVG `<line>` or `<path>` arrows positioned absolutely over a relative container. Use it when Mermaid's layout fights you, or for an "after" showing one thick-bordered deep module around greyed-out internals.

### Cross-section

For layered shallowness: horizontal bands (`h-12 border-l-4`), one per layer a call passes through. Before: 6 thin layers each doing nothing. After: 1 thick band labelled with the consolidated responsibility.

### Mass diagram

For an interface as wide as its implementation: one rectangle for each module's interface, one for its implementation. Before: nearly equal heights (shallow). After: a short interface over a tall implementation (deep).

### Call-graph collapse

Before: a tree of function calls as nested boxes. After: one box, the now-internal calls faded inside it.

## Style guidance

- Editorial, not corporate dashboard, with generous whitespace. Serif headings are optional (`font-serif` suits stone/slate).
- One accent colour (emerald or indigo), plus red for leakage and amber for warnings.
- Diagrams ~320px tall, so before and after sit side by side without scrolling.
- Module labels inside diagrams in `text-xs uppercase tracking-wider`, so they read as schematic.
- No scripts beyond the Tailwind CDN and the Mermaid ESM import, and no interactivity beyond Mermaid's rendering.

## Top recommendation section

One larger card: the candidate name, one sentence on why, and an anchor link to its card. Nothing else.

## Tone

Plain, concise English, strictly in the [Glossary](codebase-design.md#glossary)'s terms. No hedging or throat-clearing; prefer a bullet to a sentence, and cut every bullet you can.
