---
Title: Digest entries carry an id and applied lessons leave a line
Status: ready-for-agent
Blocked by: none
---

## What to build

The spec's "The digest" and "Applied lines" (user stories 11–14): an agent sees a citable id beside each lesson and writes down the lesson it acts on.

What the spec does not say:

- **The size anchor and its hint go in one commit with the doc that names them,** per ADR 0005: shipped surfaces name only shipped mechanisms.
- **The fix-commit half belongs in `/seed fix`'s Batch-review clause,** where the agent writing the commit reads it, beside the `Trackbacks:` line.

## Acceptance criteria

- [ ] `seed.mjs start` prints each digest entry on one line as `- [<type> <id8>] <content>`, with `repo-global` before the type for a repo-global lesson, and no timestamp line.
- [ ] The size anchor and the condense hint are gone from the code and from the memory harness doc.
- [ ] `/seed implement` step 5 asks for `Lesson <id8> applied: <the evidence its Check names>` in the Built section when a digest lesson changes what the agent does.
- [ ] `/seed fix` called from a Batch review writes the same line in its commit body.
- [ ] The Built format in the tracker doc lists the applied line.
- [ ] The digest tests and the `start` integration test assert the new entry format; a presence test anchors the applied line in step 5 and in `/seed fix`.
