---
Title: Resolve remaining conflicts and collisions with --force and --interactive
Status: ready-for-agent
Blocked by: 05, 06
---

## What to build

Three ways for a consumer to deal with what apply left unresolved, all from the terminal, none of them "copy the file verbatim out of `node_modules`":

- **`seedling apply --force <path>`** takes the incoming version of one named file — a `conflict`, a `collision`, or a `kept` config file whose default changed — and puts it back under automatic updates: written, then recorded exactly as an `updated` file would be, marker hash and base blob against the incoming content.
- **`seedling apply --force`** with no path takes incoming for every remaining `conflict` and `collision` (not `kept` config — a consumer who never customised anything converges in one go, but their config files stay theirs unless named).
- **`seedling apply --interactive`** stops at each unresolved file and offers overwrite / keep / diff. `diff` prints the unified diff from ticket 05 and asks again. Keep leaves the file exactly as `conflict`/`collision`/`kept` would.

Resolution is a plan step after classification, driven by an injected resolver: `--force` is a resolver that answers overwrite for the named (or all) paths; `--interactive` is a resolver that prompts over the standard streams. Tests inject a scripted resolver the same way the merge-engine spawn is injected today; the real prompt over stdin is the one thing left untested, kept thin. Without `git` on PATH, `--interactive` degrades the same loud way the merge engine does. `--dry-run` combined with `--force` prints what would be overwritten without writing.

## Acceptance criteria

- [ ] `--force <path>` on a `conflict` writes the incoming content, records marker hash and base blob against it, and the next apply reports the file as `updated`
- [ ] `--force <path>` on a `collision` does the same, and on a `kept` config file with a changed default replaces the file and records the new default so `default-changed` stops printing
- [ ] Bare `--force` resolves every `conflict` and `collision` in one run and leaves every `kept` config file untouched
- [ ] `--force <path>` naming a path that is not unresolved (already `updated`, or not shipped) is a one-line error that changes nothing
- [ ] A scripted resolver answering overwrite / keep per path drives the same outcomes through the apply seam, with the file left byte-for-byte alone on keep
- [ ] `--interactive`'s `diff` choice prints the unified diff and re-asks; the resolver contract `{ path, class, outcome, localContent, incomingContent, baseContent? } -> overwrite | keep` is documented at the seam
- [ ] `--dry-run --force` prints each file `--force` would overwrite and writes nothing
- [ ] The `conflict` and `collision` report lines name these commands as their next action
