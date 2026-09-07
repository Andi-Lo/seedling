---
Title: seed-new-issue's --type and two-step body-authoring contract are undiscoverable at the point of use
Status: needs-triage
Blocked by: none
---

## What to build

Two facts about `.seed/scripts/seed-new-issue.mjs` are already correctly documented at
`docs/agents/issue-tracker.md` line 24, but nothing surfaces them to an agent at the moment it
actually runs the script — only at whatever earlier point it happened to read that doc, if it
did at all:

1. **What `--type` does to the scaffolded body.** Omitting `--type` scaffolds the `to-tickets`
   body shape (`## What to build` / `## Acceptance criteria`); passing it scaffolds the
   wayfinder body shape (`Type:` line, `## Question`) instead — a completely different kind of
   issue (research/prototype/grilling/task investigation, not an implementation ticket). The
   script's own `--help`/usage line lists `--type <research|prototype|grilling|task>` without
   this distinction, so reading the CLI's own usage output is not enough to get it right — an
   agent (this session included, drafting `harness-node-modules` tickets 02 and 03) can
   plausibly read `task` and assume it means "this is a task-shaped ticket," pass `--type task`,
   get a wayfinder-shaped file, and have to delete and redo it.
2. **The script only ever takes the title — the body is always written afterward with
   `Write`/`Edit`, never through argv or a shell heredoc.** This isn't stated anywhere as a
   explicit rule, just implied by the script's own argument list. On Windows/PowerShell, where
   backtick is the shell's own escape character and collides directly with every markdown
   code-span a ticket body is full of, an agent that doesn't already know this two-step shape
   has no working path through a shell one-liner and reaches for whatever compiles instead — a
   Python script, a temp file, some other workaround — rather than the obvious, already-correct
   answer of just calling `Write` on the file the script already created.

Both are documentation-content problems disguised as discoverability problems: the one line at
`docs/agents/issue-tracker.md:24` already gets fact 1 right, and needs only a short addition for
fact 2. The actual gap is that nothing re-surfaces either fact at the moment an agent is about to
run `seed-new-issue.mjs` — the doc has to have been read and remembered from earlier in the same
session, with no prompt at the point of use.

**Recommended approach: a `PreToolUse` `Bash` hook that pattern-matches a `seed-new-issue.mjs`
invocation and injects both facts as context right before the command runs.** This repo already
has the wiring for it — `.claude/settings.json`'s `PreToolUse` block already has a `Bash`-matched
hook (`bash-noise-trim.mjs`), proving the slot exists, and `ticket-creation-guard.mjs` already
proves the pattern of a hook intercepting a specific ticket-tracker operation before it happens
(a `Write` to a ticket path). This is that same pattern one call earlier — pattern-match the
`seed-new-issue.mjs` invocation itself, quote `docs/agents/issue-tracker.md`'s own line back as
context, so the guidance can't drift out of sync with the one real doc it's copied from.

**Alternative considered: fold both facts into the `/to-tickets` skill's own text instead.**
Rejected — this project's own doc-ownership rule keeps tracker conventions in
`docs/agents/issue-tracker.md` specifically so a skill can reference them without duplicating
them (`docs/agents/writing.md`), and duplicating here would create a second copy that could
drift. It also wouldn't reliably fix the failure mode: an agent typically reads the skill several
turns before it actually invokes the script, so a fact stated only in skill text doesn't reliably
survive to the moment of the tool call — this session's own `--type task` mistake happened well
after `/to-tickets` had already been read in full.

## Acceptance criteria

- [ ] `docs/agents/issue-tracker.md`'s existing `--type` sentence is extended (or a new sentence
      added beside it) stating explicitly that `seed-new-issue.mjs` only ever takes frontmatter
      fields on the command line — the body is always written afterward with `Write`/`Edit`,
      never passed through argv or a shell heredoc.
- [ ] A new (or extended) `PreToolUse` `Bash` hook detects an about-to-run
      `seed-new-issue.mjs`/`npm run seed:new-issue` invocation and returns additional context
      quoting both facts from the doc above — tested the way `ticket-creation-guard.mjs`'s
      `planTicketCreationGuard` is already tested, as a pure decision function taking the command
      string and returning a plan, with the stdin/stdout wrapper kept separate.
  - [ ] The hook does not block or alter the command — it only adds context. Its concern is
        discoverability, not enforcement (enforcement of the file-shape itself is
        `ticket-creation-guard.mjs`'s job, unaffected by this ticket).
- [ ] Deliberately reproducing this session's mistake — running
      `seed-new-issue.mjs <feature> <title> --type task` intending a normal implementation
      ticket — surfaces the hook's context before or alongside the command's own output, so the
      distinction is visible without having to already know to look at
      `docs/agents/issue-tracker.md`.
- [ ] `.claude/settings.json`'s hook wiring documentation (`docs/agents/quality-gate-hooks.md` or
      wherever the hook list is enumerated) names the new hook, matching how every other shipped
      hook is already documented there.

## Open Questions

- **Whether this hook's context should quote the doc's exact sentence verbatim, or summarize
  it.** Recommended default: quote verbatim (or reference the exact line) — a paraphrase is
  itself a second copy of the fact that could drift from the doc's own wording over time, the
  same duplication risk this ticket's rejected alternative was turned down for.
- **Whether one hook should cover both facts, or split into two smaller hooks** (one for the
  `--type` distinction, one for the two-step body-authoring shape) given they trigger on the same
  event but are logically separate lessons. Recommended default: one hook — both fire on the
  identical trigger (about to run `seed-new-issue.mjs`) and both are short enough that splitting
  would add a second file with no independent value.
