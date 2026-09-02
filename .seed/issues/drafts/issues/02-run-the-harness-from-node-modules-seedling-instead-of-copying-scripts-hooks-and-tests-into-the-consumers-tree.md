---
Title: Run the harness from node_modules/seedling instead of copying scripts, hooks and tests into the consumer's tree
Status: needs-triage
Blocked by: none
---

Harness _code_ (`scripts/`, `.claude/hooks/`, tests) would run straight out of `node_modules/seedling`
instead of being copied into the consumer's tree. The discovery layer stays put in the consumer's
tree either way — `CLAUDE.md`/rules, `docs/agents/`, `.claude/skills/`, `.seed/` data all need to stay
discoverable where tools and humans already look for them.

Strongest evidence: a namespace collision, not drift. Velato has its own `scripts/setup.mjs`
(imports its own `./lib/checks.mjs`, `./lib/mcp-config.mjs`); seedling ships a same-named generic
`scripts/setup.mjs` into the consumer's `scripts/`. No merge policy fixes that — only getting harness
code out of the consumer's namespace does. Also motivates: stop shipping tests into the consumer's
tree at all; run them straight from `node_modules`.

This supersedes half of ADR 0001 and changes how hooks are wired, so it's out of scope for
`apply-ownership` and deliberately sequenced after it — once `apply-ownership` lands, its `collision`
outcome shows exactly how much of this relocation would still be worth doing.

Open design questions only touched, not resolved (this needs a grill, not a spec — `/to-spec`
synthesizes rather than interviews, and would freeze guesses here):

- How hook wiring resolves the package from a worktree that has no `node_modules` of its own —
  `$CLAUDE_PROJECT_DIR/node_modules/...` doesn't walk up the way Node's own module resolution does.
- Where the consumer's config module lives so the gate runner can still import it.
- What `seed:ui` writes, and where, once the code isn't local to the consumer's tree.
- Which ADR supersedes half of ADR 0001.

Related but separate idea, not this ticket: `seedling adopt` — the reverse direction, turning a
consumer's local fix into a patch upstream into seedling. `check-skills-contract.mjs` is the concrete
case: velato patched it locally, seedling later fixed it differently, and now they conflict.
