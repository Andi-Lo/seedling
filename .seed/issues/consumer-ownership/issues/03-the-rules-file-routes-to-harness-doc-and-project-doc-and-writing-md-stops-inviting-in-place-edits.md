---
Title: The rules file routes to Harness doc and Project doc and writing.md stops inviting in-place edits
Status: ready-for-agent
Blocked by: 02
---

## What to build

The rules file becomes the only router between a **Harness doc** and its **Project doc**
(ADR 0009). `.claude/rules/seedling.md` states the pairing once, generically — Harness docs live
under `.seed/agents/docs/`; a project's own additions to any of them live at the same filename
under `docs/agents/`, read when present — and its per-topic pointers (already moved by 02) stay
as they are. No Harness doc references a consumer path; a conditional "also read X if it exists"
at the bottom of a leaf doc is the pointer shape that doesn't get followed.

`writing.md` stops contradicting the apply policy. Its ownership table gains a class column
(`harness` / `config` / yours), every row for a moved doc shows the new path, and the sentence
inviting the consumer to extend the table in place becomes an instruction to extend it in their
Project doc. The row for `CLAUDE.md`, `.claude/rules/seedling.md`, `CONTEXT.md`, `docs/adr/`,
and `docs/explainers/` already say whose they are in prose; the column makes it mechanical.

`.claude/rules/seedling.md`'s "Domain docs" line and the `/explain` Skill's pointer at the
explainer convention are checked to read correctly against the new pairing rule.

## Acceptance criteria

- [ ] `.claude/rules/seedling.md` contains one sentence stating the Harness doc / Project doc
      pairing generically, naming both directories and the filename-mirror rule.
- [ ] No file under `.seed/agents/docs/` references `docs/agents/` (grep returns nothing).
- [ ] `writing.md`'s ownership map has a class column and every row's path is current.
- [ ] `writing.md` no longer says "a consumer project extends this table"; it says where a
      project's additions go.
- [ ] Seedling's own checkout loads the rules file without a broken pointer (open a session, or
      run the Skills contract, which resolves the same links).
- [ ] `npm run test:scripts` passes.
