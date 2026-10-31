<!-- Generated from .claude/skills/seed/docs/instructions.md by `seed.mjs rules`. Edit the source, not this file. -->

# Seedling instructions

## The workflow

Seedling's workflow is the `/seed` Skill: `/seed <command>` runs one command, and `/seed help <question>` names the command that fits. Its router, `.claude/skills/seed/SKILL.md`, lists every command and the shared tracker conventions.

## The tracker

Issues and specs are markdown files under `.seed/issues/<feature-slug>/`. The files are the tracker: never reach for `gh issue` to find or close work. Work on an Issue opens with `node .claude/skills/seed/scripts/seed.mjs start <issue path>` and ends with `node .claude/skills/seed/scripts/seed.mjs close <issue path>`; `.claude/skills/seed/docs/issue-tracker.md` has the rules.

## Findings during implementation

Something turns up while you work an Issue. Ask: **would this problem still exist if this Issue had never been written?**

- **No** — it is a shortcoming of what you are delivering. Fix it in this Issue and open nothing.
- **Yes** — it is pre-existing. Suggest an Issue rather than creating one. Once agreed, `seed.mjs new-issue` writes it; either fix it now on the same branch and close it (its own commit, its own trailer), or leave it `ready-for-agent` and move on.

Never append a finding to the Issue you are on, nor to a closed one. Not worth a line in the PR description? Then it needs no Issue. `/seed fix "<bug description>"` runs this fork for one defect, mid-Issue or after the close.

## Docs

Harness docs live under `.claude/skills/seed/docs/<name>.md`. A project's own additions to one live at the same name under `docs/agents/<name>.md` and are read alongside it when present. Check optional project files and directories for existence before reading or searching them; a missing `docs/agents/` is normal. The project's glossary is `CONTEXT.md` and its decisions are in `docs/adr/`.

### Architecture document

Before reading architecture guidance, resolve `docs.architecture` from `.seed/config.json` if that config exists. An override must be a non-empty string naming a file path relative to the repository root and within it; any directory name or filename is valid. If the configured file is missing or the override is invalid, stop with a configuration error naming the key and path; use the configured path rather than falling back or searching for another file. Without an override, read root `ARCHITECTURE.md` only if it exists; otherwise continue without architecture guidance. Check each optional path separately before issuing a read, listing, or search.

When creating an architecture document, use the configured destination, or root `ARCHITECTURE.md` without an override; a missing destination is expected and may be created with its parent directories. Use this same rule across workflow commands, and pass the resolved path or explicit absence to delegated agents.

## Quality gate

Hooks run every check through `seed.mjs hook <Event>`. Before a turn ends, the gate runs the built-in checks — `seed.mjs validate`, `seed.mjs validate-memory` and `seed.mjs check-bundle` — then the project's own steps from `.seed/config.json`, and blocks until they pass. `seed.mjs close` runs the same gate before it commits.

## Writing

- Write prose for the reader who arrives today: describe the current state, never the change that produced it. The commit message holds the transition.
- Use the active voice, positive form, and the concrete word. Cut every word that carries nothing.
- Add a code comment only where the intent is not obvious from the code or the code handles a tricky case. Prefer a precise name to a comment, and write for a senior engineer who knows the language.
