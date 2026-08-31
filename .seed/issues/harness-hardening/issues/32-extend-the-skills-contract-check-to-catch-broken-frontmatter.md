---
Title: Extend the skills contract check to catch broken frontmatter
Status: ready-for-agent
Blocked by: none
---

## What to build

`scripts/lib/skills-contract.mjs` (`checkSkillsContract`, wired into the turn-ending gate via `scripts/check-skills-contract.mjs`) checks three things about a shipped Skill — dead relative links, invalid `Status:` values, dangling `/skill` references — but never parses or validates the YAML frontmatter block itself. A `description:` value with an unquoted `: ` (colon followed by space) breaks GitHub's/the harness's YAML parser exactly the way `.seed/scripts/lib/seed-tracker.mjs`'s `validateIssueFrontmatter` already guards against for issue tickets (`Title`/`Blocked by`, gated behind `seed-validate-issues.mjs --strict`). Nothing catches the same class of break in a Skill's own frontmatter, so it recurs unnoticed until something downstream chokes on the malformed YAML.

Add a fourth check that flags an unquoted `: ` inside a frontmatter field value, across every shipped `SKILL.md` — mirroring the existing colon rule rather than inventing a new one.

## Background

Found via `/fix` after `skills/explore-spec/SKILL.md`'s `description:` field broke on `"Also works one tier down: pointed at a feature..."` (fixed directly, in the same turn as this ticket). The user noted this has happened more than once and asked for the same automation issue tickets already get.

Two things learned while investigating, so the next session doesn't re-derive them:

- **No YAML parser is vendored in this repo** (`node_modules` has no `yaml`/`js-yaml`/`gray-matter`). The existing issue-frontmatter check doesn't parse YAML either — it does a targeted `: ` substring check on known plain-scalar fields. Follow that precedent rather than adding a dependency for this.
- **The check must not gate on harness-coupling.** `checkSkillsContract`'s other three checks only run against Skills that reference `.seed/`, `docs/agents/`, or `Status:` — the reasoning being only those have a contract with seedling to violate. Frontmatter validity isn't that kind of contract: every shipped Skill has a `name:`/`description:` frontmatter block the harness parses to know the Skill exists at all, so this check should run against **every** `SKILL.md` under `skills/`, not just the harness-coupled subset.
- **A quoted value is not a violation.** `skills/pr-summary/SKILL.md`'s `argument-hint:` field already contains `: ` inside a double-quoted string (`"Optional: 'doc'/..."`) — that's valid YAML. The check needs to recognize a value already wrapped in matching quotes and skip it, or it'll false-positive on exactly the escape hatch YAML provides.

## Acceptance criteria

- [ ] `checkSkillsContract` (`scripts/lib/skills-contract.mjs`) gains a check that flags an unquoted `: ` (colon followed by space) inside a frontmatter field value, for every `SKILL.md` under `skills/` — not gated by the harness-coupling filter the other three checks use
- [ ] A frontmatter value already wrapped in matching quotes is not flagged (regression case: `skills/pr-summary/SKILL.md`'s `argument-hint:` field)
- [ ] `node scripts/check-skills-contract.mjs` fails against a fixture Skill with an unquoted colon-space in its frontmatter, and passes once the fixture is fixed
- [ ] `scripts/lib/skills-contract.test.mjs` covers the new check's positive and negative cases, including the quoted-value regression case above
- [ ] `npm run format`, `npm run lint`, and `npm run test:scripts` all pass
