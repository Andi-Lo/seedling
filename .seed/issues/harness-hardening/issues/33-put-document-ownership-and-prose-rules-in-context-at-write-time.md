---
Title: Put document ownership and prose rules in context at write time
Status: needs-triage
Blocked by: none
---

## What to build

Two documentation defects keep reaching review, and they share one cause: the
rule exists, and it is not in the agent's context at the moment it writes.

- **Placement.** An agent writing one document restates what another already
  owns, or puts content in the wrong file. It reads the document it has in mind,
  not the set.
- **Vantage.** An agent writing during the change that motivates it narrates the
  transition, so the prose only parses for a reader who knows the previous
  version.

Treat these as one effort rather than two. Both are fixed by the same move:
carry the rule to write time. Neither is fixed by another review pass.

Two halves, one surface:

1. **A document-ownership map, positive form.** State what each document owns —
   `CONTEXT.md` owns term definitions, `docs/WORKFLOW.md` owns phase mechanics,
   `docs/agents/issue-tracker.md` owns tracker file format and operations, ADRs
   own hard-to-reverse decisions, `CLAUDE.md` owns the agent's standing rules —
   and add the write-time question it answers: before writing a paragraph, ask
   which document owns it.
2. **The vantage rule, reachable while writing.** "Docs describe the state; git
   describes the transition. Every sentence must be true for a reader who
   arrived today." Currently in no authoring path at all.

## Background

Both defects were diagnosed on the `claude/zero-decision-ticket-capture-74c69e`
branch on 2026-08-31, after a `/orchestrate` run over `tracker-lifecycle`.

**Placement — the rules exist, scattered and negated.** `docs/WORKFLOW.md`
states one: "It is not a reference for the tracker's file format
(`docs/agents/issue-tracker.md`), the agent's rulebook (`CLAUDE.md`), or the full
skill map." That rule lives inside `WORKFLOW.md`, in negative form, and so is
visible only to an agent already reading `WORKFLOW.md` — never to the agent
writing `issue-tracker.md` who is about to duplicate workflow content. Which is
what happened: the `## Specs are founding records` section restated `CONTEXT.md`'s
**Spec** definition and `WORKFLOW.md`'s Phase 1, and was collapsed by hand in
`cfecd08`. `docs/agents/domain.md` is a reading map ("Before exploring, read
these"), not a writing map; no writing map exists.

By `/writing-for-agents`' own vocabulary the placement rules are scattered,
stated by negation, and carry no context pointer — three failure modes that skill
names, committed by this repo against its own document set.

**Vantage — the rule reaches no authoring skill.** Grepping `skills/` for
`clean-english` returns exactly one non-self reference: `orchestrate` §8, "run
both generated sections through `/clean-english` before presenting them" — a pass
over already-written prose in a skill that only runs on a completed batch. The
skills whose job is producing prose (`to-spec`, `to-tickets`, `create-readme`,
`document-architecture`, `explain`, `domain-modeling`, `write-a-skill`,
`handoff`, `grill-with-docs`) reference `clean-english`, `writing-for-agents`,
and `code-comments` a combined zero times. `code-comments` is wired better —
`code-review` pastes it in and `implement` makes its findings a hard gate — but
both fire after the writing.

**Current workarounds, both to be kept.** A repo-global memory entry
(`c652928e-5650-41f9-9193-87bfec597510`) carries the vantage rule into the
`seed:start` digest; it is per-repo, so it patches this repo while the skills
ship the gap to every consumer. And the maintainer runs a manual post-`seed:close`
pass — "check `WORKFLOW.md`, `CONTEXT.md`, `issue-tracker.md` against those three
skills". That pass is the right shape and should survive: cross-document
consistency needs every document in context at once, which is review-time work by
nature. The defect is that it re-derives the placement rules every run.

**Rejected: a grep-based Stop-gate step.** The proposal was a
`prose-vantage.test.mjs` wired into `GATE_STEPS`, matching a closed vocabulary
(`no longer`, `previously`, `used to`, `the old`, `replacing`, `until ticket`,
`as of ticket`, `today's behavior`), with a `readme-scripts.test.mjs`-style
allowlist for exceptions. Measured before rejecting: the full list returns ~40
hits across the repo, of which 2 are real (~5% precision). The strongest subset —
the ticket-citation family — returns 4 hits, all 4 legitimate (`Blocked until #05
and #06` is a dependency declaration). A gate at that precision trains reflexive
allowlist entries, and needing to seed the allowlist with ~38 pre-existing
exceptions to reach green means the pattern describes a vocabulary, not a defect.
What discriminates is "does this sentence require the reader to know a prior
version of this repo", which needs a reader model and is not greppable. Do not
re-propose the gate without new precision data.

**Also rejected: a fourth skill.** The three prose skills decompose cleanly by
scope — `clean-english` judges the sentence, `code-comments` judges whether a
comment should exist, `writing-for-agents` judges the document. None of them owns
the document _set_, and a generic skill cannot: which document owns what is
repo-specific data. It belongs in this repo's own always-loaded context, not in a
shipped skill.

## Open questions for triage

- Where does the ownership map live? Inline in `CLAUDE.md` (always loaded, costs
  every turn) or in a `docs/agents/` file behind a sharpened pointer (cheaper,
  fires only if the pointer works — the failure mode already seen with
  `dist-manifest.mjs`).
- Does the map cover only the standing docs, or also specs, tickets, ADRs, and
  closure notes? The `.seed/` records have placement rules too ("a spec is a
  record, cite don't sync"), currently in `issue-tracker.md` and `CONTEXT.md`.
- How does the vantage rule reach write time — a pointer added to each authoring
  skill, or one line beside the ownership map, given both are write-time rules
  about prose?
- Does any of this ship to consumers? The skills do; the map is this repo's own.
  A consumer inherits the same gap with different documents.

## Acceptance criteria

- [ ] TODO — write these at triage, once the open questions above are settled.
