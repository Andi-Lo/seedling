# The workflow ships as one `/seed` skill bundle

From v5, seedling's workflow ships as a single Skill, `.claude/skills/seed/`, invoked as `/seed
<command>`. The folder holds everything seedling owns — the router, one reference per command, the
harness docs, and the code — and is both the source seedling edits and the artifact `sync` copies
([ADR 0010](0010-seedling-writes-only-paths-it-owns.md)). Decided 2026-10-27 while grilling the v5
scope.

v4 ships 39 Skills flat into the consumer's `.claude/skills/`. Their plain names collide with
user-level Skills of the same name: on the maintainer's own machine, a session loaded the
user-level `grill-with-docs` instead of seedling's project copy. Consumers add Skills of their own
beside seedling's (`drafty`'s `autonomous`), so nothing in that directory says which entries
seedling may replace. About eleven Skills repeat the same tracker conventions, every session loads
39 descriptions, and several of the Skills — `mcp-builder`, `create-readme` — are not part of the
workflow at all.

## The bundle

The layout follows the `impeccable` Skill:

```
.claude/skills/seed/
  SKILL.md       router: no argument shows the flow map; `help <question>` picks a command
  reference/     one file per command, plus the methods the commands load
  docs/          the harness docs (formerly .seed/agents/docs/)
  scripts/       the core code, shipped as written
  VERSION
```

Commands: `help`, `grill`, `explore`, `research`, `prototype`, `handoff`, `spec`, `tickets`,
`triage`, `implement`, `fix`, `review`, `remember`, `orchestrate`, `explain`, `architecture`.

References the commands load: `grilling`, `domain-modeling`, `codebase-design`, `testing`,
`diagnosing-bugs`, `code-comments`, `clean-english`, `document-architecture`.

Choices within the set:

- `ask-matt` becomes the router itself, with `help` as its command; the name explained nothing
  about the harness.
- `tdd` becomes the `testing` reference. Its value for agents is test quality — no tautological
  assertions, no mocked internals, tests only at agreed seams — not the red-green ritual.
  Red-first survives only in `fix`, as reproducing the bug with a failing test.
- `clean-english` and `code-comments` also ship as short always-on rules in the generated
  instruction files; the full references stay for review passes.
- `architecture` surveys both module depth and placement drift. `ARCHITECTURE.md`, written through
  `document-architecture`, holds the placement map that each spec's `## Placement` section draws
  from.
- `wayfinder` is dropped; `orchestrate`'s idea mode covers its use.
- Skills outside the workflow leave seedling: `mcp-builder`, `create-readme`, `security-audit`,
  `skill-reviewer-and-enhancer`, `write-a-skill`, `writing-for-agents`, `clean-code`, `grill-me`,
  `teach`, `to-questionnaire`, `wizard`, `pr-summary`, `resolving-merge-conflicts`.

The folder is source and artifact at once. Markdown is edited in place, and the code ships
unbundled under `scripts/`: the core has no third-party runtime dependency, and the tracker UI's
libraries are vendored. `sync` copies the folder without its `*.test.mjs` files. There is no build
step, no generated file, and no mirror.

`WORKFLOW.md` splits by reader. Seedling's README carries a condensed tutorial for people; the
router and the command references carry the parts an agent acts on. `/seed help` links the README
at the tag in `VERSION`.

## Considered Options

- **Prefix every Skill with `seed-`** — rejected. It fixes the collision but keeps 39 descriptions
  in every session and the conventions repeated across Skills.
- **Bundle all 39 Skills** — rejected. One description cannot trigger unrelated jobs such as
  `security-audit` or `mcp-builder`; `impeccable` works as one Skill because everything it does is
  frontend design.
- **Bundle the code into one generated `seed.mjs`** — rejected. With nothing to bundle, a build
  step, a committed generated file, and a freshness test buy only tidiness.
- **Keep a separate markdown source directory and mirror it into `.claude/skills/`** — rejected.
  Nothing transforms the markdown, so the mirror and its drift test would return for no gain.

## Consequences

- This narrows [ADR 0004](0004-seedling-owns-skill-content.md): seedling owns its workflow's Skill
  content, not a general Skill library. Its addendum's committed mirror is superseded.
- This narrows [ADR 0009](0009-docs-is-the-consumers-harness-docs-live-under-seed-agents-docs.md):
  harness docs move from `.seed/agents/docs/` into the bundle's `docs/`, leaving `.seed/` as
  consumer data only. Project docs stay at `docs/agents/<name>.md`.
- Slash commands change from `/implement` to `/seed implement`. Copilot runs Skills as slash
  commands with arguments, so the same form works there.
- The skills contract check turns into a check of the bundle's internal links.
- `remember` is invoked by the model when it notices a lesson, so the bundle's description must
  name that job.
- **Narrowed (2026-10-27):** [ADR 0012](0012-work-and-review-per-batch-not-per-ticket.md) folds
  `orchestrate` into `implement` and adds `spike`, so the command list loses `orchestrate` and
  gains `spike`. The `architecture` bullet above no longer holds: there is no placement map.
  `ARCHITECTURE.md` holds structural conventions, a spec's `## Placement` names its area and
  interface, and `architecture` surveys drift against the conventions.
