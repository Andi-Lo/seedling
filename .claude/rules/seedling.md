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

A size limit takes the same test. A file or folder this Issue takes past its limit is this Issue's to split. A file or folder already past its limit at the branch's merge-base is pre-existing: in the end report, suggest an Issue that splits it, and add only what this Issue needs. Never reformat, collapse or shuttle code, nor add a `structure` exemption the user did not ask for, to get under a limit.

## Docs

Harness docs live under `.claude/skills/seed/docs/<name>.md`. A project's own additions to one live at the same name under `docs/agents/<name>.md` and are read alongside it when present. Check optional project files and directories for existence before reading or searching them; a missing `docs/agents/` is normal. The project's glossary is `CONTEXT.md` and its decisions are ADRs.

A command that reads or creates an architecture source — the architecture document, the ADR directory, a nested instruction file, `CONTEXT.md` — resolves its path per `.claude/skills/seed/docs/architecture-document.md`.

## Quality gate

Hooks run every check through `seed.mjs hook <Event>`. Before a turn ends, the gate runs the built-in checks — `seed.mjs validate` and `seed.mjs validate-memory` — then the project's own steps from `.seed/config.json`, and blocks until they pass. `seed.mjs close` runs the same gate before it commits.

Before adding a check or hook of your own, read "Adding your own checks and hooks" in `.claude/skills/seed/docs/quality-gate-hooks.md`.

## Writing

- Write prose for the reader who arrives today: describe the current state, never the change that produced it. The commit message holds the transition.
- Use the active voice, positive form, and the concrete word. Cut every word that carries nothing.
- Add a code comment only where the intent is not obvious from the code or the code handles a tricky case. Prefer a precise name to a comment, and write for a senior engineer who knows the language.
- A file's text goes through the Write or Edit tool; Bash only redirects a program's output, and a scripted change is a script file run with node.
