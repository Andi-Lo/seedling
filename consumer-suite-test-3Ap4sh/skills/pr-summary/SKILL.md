---
name: pr-summary
description: "Generates a structured pull-request description from the current branch's git diff and session changes. Use when creating a PR, writing a PR description, summarizing branch changes, generating release notes, or user mentions 'pull request', 'PR description', 'pr summary', 'summarize changes', 'what changed'."
argument-hint: "Optional: 'doc'/'document'/'markdown'/'md' to save a file (default: chat only); or a base branch name"
---

# PR Summary

Generates a structured markdown PR description from the current branch's commits and changed files.
Be extremely concise. Sacrifice grammar for the sake of concision.

By default this only shows the description in chat — it does **not** write a file. Pass `doc`, `document`, `markdown`, or `md` as the argument to also save it to a file ready to paste into GitHub/GitLab/Bitbucket.

## Procedure

### 0. Parse the argument

- **No argument** — don't save a file. Show the description in chat only (step 5). Auto-detect the base branch (step 1).
- **Argument matches, case-insensitively, `doc`, `document`, `markdown`, or `md`** (whole word — a substring like "markdownlint" doesn't count) — save the file (step 5). Auto-detect the base branch.
- **Any other argument** — treat it as a base branch override (e.g. `/pr-summary main`); still don't save a file unless the argument *also* contains one of the words above (e.g. `/pr-summary doc main` saves a file against `main` as the base).

### 1. Gather branch context

Run these commands to collect the raw data:

```bash
# Determine base branch (use argument if provided, else detect)
# Uses local tracking ref — no network call required
BASE=$(git symbolic-ref refs/remotes/origin/HEAD 2>/dev/null | sed 's@^refs/remotes/origin/@@' || echo "develop")

# Commits on this branch
git log --oneline --no-merges origin/$BASE..HEAD

# Files changed
git diff --stat origin/$BASE..HEAD

# Full diff (for understanding intent)
git diff origin/$BASE..HEAD
```

If step 0 classified the argument as a base branch override, use it instead of the auto-detected one. Don't pass a doc-mode keyword (`doc`, `document`, `markdown`, `md`) through as a branch name.

### 2. Check session history

Use the `get_changed_files` tool (if available) to cross-reference files touched in the current session for additional context on *why* changes were made.

### 3. Analyse changes

Group the diff into logical themes:
- **New features / capabilities** — new files, new exported symbols, new routes/endpoints
- **Bug fixes** — error handling changes, condition corrections, test regressions fixed
- **Refactors** — renames, extractions, restructuring with no behaviour change
- **Config / build / deps** — package.json, lock files, CI, Dockerfiles
- **Tests** — new or updated test files
- **Docs** — README, changelogs, comments

### 4. Write the PR description

Use [PR-TEMPLATE.md](./assets/PR-TEMPLATE.md) as the structure.

Fill in each section from the analysis:

| Section | Source |
|---|---|
| Title | Imperative-mood one-liner summarising the primary change |
| Summary | 2-4 sentence plain-English explanation of *what* and *why* |
| Changes | Bullet list grouped by theme (see step 3) |
| Testing | How to verify: commands, scenarios, screenshots if UI |
| Breaking changes | Anything that affects public API, config shape, or migration |
| Related issues | Link patterns: `Fixes #123`, `Closes #456`, `Ref #789` |

### 5. Deliver the result

**Doc mode not requested (default)** — present the description directly in the chat response, as markdown, using the same sections as [PR-TEMPLATE.md](./assets/PR-TEMPLATE.md). Don't write a file. Stop here.

**Doc mode requested** — write the result to `PR_DESCRIPTION.md` in the repo root (or the path the user specifies). Confirm the path and offer to copy it to the clipboard.

## Quality checks

Before handing off the description, verify:

- [ ] Title is imperative-mood and ≤72 chars
- [ ] Summary explains *why*, not just *what*
- [ ] All significant files/modules are represented (for large diffs >500 lines, per-directory coverage is sufficient)
- [ ] Breaking changes section is present (even if "None")
- [ ] No internal jargon that an external reviewer wouldn't understand

## Tips

- If commits are squash-heavy or poorly messaged, rely on the diff analysis over commit messages.
- For large diffs (>500 lines changed), summarise per-directory rather than per-file.
- If the user provides a ticket/issue number, prepend it to the title: `[PROJ-123] Add ...`
