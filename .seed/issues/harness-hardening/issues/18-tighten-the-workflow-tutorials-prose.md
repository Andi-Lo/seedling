---
Title: Tighten the workflow tutorial's prose
Status: done
Blocked by: none
---

## What to build

`docs/WORKFLOW.md` reads talkative: long em-dash chains, doubled justifications, sentences that restate their own point ("Two lifetimes are at play here, and they're different"), and hedging lead-ins. A full prose pass — shorter sentences, one justification each, no content or structure changes. Diagrams, headings, the table, and every rule stay as they are.

## Acceptance criteria

- [x] Every section rewritten for brevity with its content, rules, and examples intact
- [x] No heading, diagram, or table row changed in substance
- [x] npm run format and npm run lint pass
