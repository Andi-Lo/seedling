---
Title: SETUP_STEPS is a config-class seam for project setup steps
Status: ready-for-agent
Blocked by: none
---

## What to build

`setup` gets the seam the quality gate already has. A `config`-class module at the consumer's
root (working name `scripts/setup-steps.mjs`, chosen not to collide with velato's own
`scripts/setup.mjs`) exports an ordered `SETUP_STEPS` list, empty by default, with a header in the
consumer's voice saying it is theirs and what a step looks like — the `GATE_STEPS` pattern
verbatim. `npm run setup` runs seedling's own steps first, unchanged, then the consumer's.

`setup` imports the module dynamically from the consumer's repo root, resolved from the working
directory the way the tracker scripts already resolve theirs — not from the script's own file
location, which is wrong the moment harness-node-modules relocates `setup.mjs` into
`node_modules/seedling`. This is the same dynamic-import move that spec prescribes for
`GATE_STEPS`, done here first.

Missing or malformed module: one line to stderr naming the expected path, seedling's steps still
run, non-zero exit. A broken seam degrades loudly, never silently.

The motivating case is drafty's Chromium install step, which today lives in a `harness` file and
is reverted on every apply.

## Acceptance criteria

- [ ] The module ships `config`-class: created on first apply, `kept` on every later one, and
      listed under `default-changed` if seedling's shipped default changes.
- [ ] With an empty list, `npm run setup` behaves exactly as before.
- [ ] With two consumer steps, they run after seedling's install steps, in order, and a failing
      consumer step stops the run non-zero (existing runner semantics).
- [ ] With the module missing, `setup` prints one stderr line naming the path, runs seedling's
      steps, exits non-zero.
- [ ] Run from a subdirectory of the consumer, `setup` still resolves the consumer-root module.
- [ ] The manifest coverage and class tests pass with the new entry.
- [ ] `node --test scripts/lib/setup.test.mjs` passes.
