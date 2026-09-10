---
Title: Ownership headers on every shipped code file held in step by a parity test
Status: ready-for-agent
Blocked by: 03, 04
---

## What to build

Every shipped code file opens with an **Ownership header** (see `CONTEXT.md`): a fixed first-line
comment per class, in the consumer's terms —

- `config`: yours; seedling created it once and never rewrites it; edit freely.
- `harness`: seedling's; overwritten on every apply, local edits are lost; project changes go to
  _<the config-class seam or the mirrored Project doc>_ — the one clause the author fills per file.
- `merge`: shared; both sides edit it and apply three-way merges.

The three strings are defined once beside the class definitions and exported next to the class
lookup, so the parity test, the file authors, and any future stamp read one source. Docs carry no
header — the path is the signal (ADR 0009). Seedling's own checkout carries the headers too; it
is a consumer of itself.

`quality-gate-steps.mjs`'s header is rewritten in the consumer's voice: it is theirs, add a
typecheck step here — replacing the current text that reads as seedling's about seedling's
template and made a maintainer expect it to be reverted.

A parity test, beside the other `*-parity.test.mjs` files and excluded from shipping for the same
reason they are, reads every `copy`-tier `.mjs`/`.js` file and fails naming the file and the
expected class when its header is missing or disagrees with its manifest class.

## Acceptance criteria

- [ ] Header strings are exported from the manifest module beside the class lookup, one per class.
- [ ] Every `copy`-tier `.mjs`/`.js` file's first comment matches its class's header; the parity
      test passes.
- [ ] Removing a header, or changing one file's class in the manifest without updating its
      header, fails the parity test naming that file and the class it expected.
- [ ] Every `harness` header's "project changes go to" clause names a real path or seam.
- [ ] `quality-gate-steps.mjs` and `setup-steps.mjs` open with the `config` header and say to
      edit them.
- [ ] The parity test is in `MANIFEST.exclude` with a one-line reason.
- [ ] `npm run test:scripts` passes.
