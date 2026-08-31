---
Title: Zero-decision ticket capture
Status: ready-for-agent
Blocked by: none
---

## What to build

`npm run seed:draft -- "the thing"` — capture anything (an idea, a chore, a bug hunch)
with zero decisions: no feature slug, no body, no status choice. It lands as a
`needs-triage` ticket under `.seed/issues/drafts/`, frontmatter only, no body.

Naming settled 2026-08-31: `drafts` / `seed:draft`. "seedbed"/`seed:sow` was chosen on
2026-08-30 and reverted the same day — metaphor stays out of mechanism names per branding
ticket 01, promoted to ADR 0006
(`docs/adr/0006-brand-lives-in-the-prefix-not-the-mechanism.md`). "intake" (this ticket's
own original working name) and "inbox" were both rejected on taste.

This attacks the pain that pushes quick capture out of the tracker entirely: today
`seed:new-issue` demands a feature slug up front, and "which bucket? does it need a spec?"
is exactly the decision an idea-in-passing hasn't earned yet. Deferring that decision is
the fix — a fuller CLI that still asks for a feature first would not be.

Design, settled during grilling:

- **`.seed/issues/drafts/` is an ordinary feature directory** — `seed-index.mjs` already
  treats every `.seed/issues/*` dir with an `issues/` subfolder as a feature, so it needs
  no index-code changes and sorts normally (alphabetically) into INDEX.md's existing
  Open/In progress/Done grouping. It never gets a `spec.md` — capture is zero-decision by
  definition, so there's no founding record to write; its meaning lives in
  `docs/agents/issue-tracker.md` instead. See the **Draft** term in `CONTEXT.md`.
- **No promote/supersede tooling, no linkage.** Original framing ("the no-grill lane into
  an area") is reversed: a Draft is disposable scratch input, not a tracked unit that
  gains a formal successor. Its only two fates are getting read by an agent as raw
  material for `/explore-spec` or `/grill-with-docs` (which produces its own independent
  spec/tickets with no back-reference), or getting deleted (`rm`/`git rm`, no seed script
  involved) whenever. It's never claimed, never closed, never named in a `Ticket:`
  trailer.
- **Own script, `.seed/scripts/seed-draft.mjs`**, not a flag on `seed-new-issue.mjs` — the
  behavior diverges too much to bolt on: no feature-slug argument, auto-creates
  `.seed/issues/drafts/issues/` on first use (`mkdirSync(..., { recursive: true })`,
  unconditional — unlike `seed-new-issue.mjs`, which errors if the feature dir doesn't
  exist yet), fixed `Status: needs-triage` / `Blocked by: none`, no flags at all.
- **Body is frontmatter only** — no `## What to build`/`## Acceptance criteria` scaffold.
  Those imply formal tracking a Draft doesn't have; the title is the whole idea, and
  anything more gets typed in by hand.
- **Rejects a title containing `": "` at capture time**, via
  `validateIssueFrontmatter(content, { checkColonRule: true })` — fails fast with the same
  wording `seed-validate-issues.mjs --strict` uses, instead of writing a file that breaks
  the Stop gate later.

## Acceptance criteria

- [ ] `npm run seed:draft -- "some idea"` creates `.seed/issues/drafts/issues/01-some-idea.md`
      with `Title: some idea`, `Status: needs-triage`, `Blocked by: none`, and no body
      beyond the frontmatter fence, when `.seed/issues/drafts/` does not yet exist.
- [ ] Running it again auto-numbers the next file (`02-...`) without touching the first.
- [ ] A title containing `": "` is rejected before any file is written, with a clear error
      message.
- [ ] `npm run seed:index` includes `drafts` in `INDEX.md` via the existing grouping — no
      `seed-index.mjs` changes.
- [ ] `npm run seed:validate` passes on a freshly captured draft.
- [ ] `npm run test:scripts` covers `seed-draft.mjs` (creates the dir, auto-numbers,
      rejects a colon-rule violation) via a script-level `.test.mjs`, matching the
      `seed-new-issue.test.mjs` pattern (shells out to the script itself).
- [ ] `docs/agents/issue-tracker.md` documents `seed:draft`, the `drafts` folder, and that
      Drafts are exempt from the claim/close ritual and carry no promote linkage.
- [ ] `package.json` gains a `seed:draft` script entry.
