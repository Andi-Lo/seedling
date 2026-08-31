---
Title: Put document ownership and prose rules in context at write time
Status: ready-for-agent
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

## Settled by grilling, 2026-08-31

**A new `docs/agents/writing.md` owns this whole class of rule.** Write-time
obligations — "before you write X, check Y" — are a class, not three unrelated
items, and `CLAUDE.md` cannot absorb them one at a time without becoming the
sprawl it is meant to prevent. One document owns the class, so obligation four
and five cost `CLAUDE.md` nothing. The manifest rule currently inline at
`CLAUDE.md`'s "Code quality gates" section moves there too; it was added on
2026-08-31 as the file's only inline rule pointing nowhere, which is the
accretion this structure exists to stop.

**`CLAUDE.md` gains exactly one pointer**, with the trigger stated as a concrete
file-path condition rather than an abstract moment: "Writing or editing a `.md`
file? `docs/agents/writing.md` says which document owns what." The earlier
argument for inlining the map rested on the claim that an agent cannot recognise
when it is about to write — withdrawn. "I am about to edit a `.md` file" is a
condition an agent recognises. What failed for the manifest rule was the absence
of any pointer, not the weakness of one; `CLAUDE.md`'s existing pointers to
`docs/agents/issue-tracker.md` do fire.

**No hook.** Ruled out on portability, not on fit (now [ADR 0007](../../../../docs/adr/0007-a-rule-that-must-hold-everywhere-lives-in-text.md)): seedling is used in projects
where Claude Code hooks are unavailable, and there every gate is silent — no Stop
gate, no `manifest-coverage`, no frontmatter validation — so documentation is the
only delivery mechanism that works. `CONTEXT.md`'s **Write-seam nudge** already
settled the same reasoning for the memory nudges ("never a hook ... the judgment
it asks for is exactly what a hook cannot make, which is why it lives in Skill
text"). This rule is that class.

**The map covers every standing doc**, one line each: `CLAUDE.md`, `CONTEXT.md`,
`docs/adr/`, `docs/WORKFLOW.md`, the five `docs/agents/` files,
`docs/explainers/`, and `README.md` (marked seedling-only — it is the one mapped
document that does not reach a consumer). `.seed/` record placement gets a single
row deferring to `docs/agents/issue-tracker.md`, which already owns it. A partial
map is worse than none: it reads as exhaustive while omitting half the tree.

**The map is the sole authority on placement**, so statements it fully covers are
deleted rather than kept in parallel. In practice that is one edit:
`docs/WORKFLOW.md`'s "It is not a reference for ..." exclusion clause. Two
statements stay, because each says something the map does not — `CLAUDE.md`'s
memory discriminator ("too granular for `CONTEXT.md` or an ADR") and
`docs/agents/issue-tracker.md`'s reader cross-reference ("`CONTEXT.md` defines
both terms").

**The vantage rule lands in `/clean-english` as a new rule**, its portable home,
where none of the existing fourteen covers it — "pitch at the reader's level" is
about expertise, not about when the reader arrived. `docs/agents/writing.md`
states it compressed in one line and points at the skill for the full pass.

**Everything here ships.** `CLAUDE.md` and `docs/agents/` are both `MANIFEST.copy`
tiers, so a consumer receives the pointer and the map; ten of the eleven mapped
documents exist in a consumer tree (eight `copy`, two `stub`). The map carries one
line telling a consumer to add rows for their own documents.

## Out of scope

- **A parity test guarding the map against drift.** Deferred deliberately, not
  forgotten: the map would be checked for a row per `docs/agents/` file and root
  doc, and for naming no document that no longer exists (the
  `readme-scripts.test.mjs` shape, maintainer-only via `MANIFEST.exclude` since a
  consumer owns their own `CLAUDE.md` and docs). Land the map first and see
  whether it drifts; a guard written before there is anything to guard prices in
  a shape the map has not settled into yet.

## Still open

- Whether the class earns a `CONTEXT.md` term. It is adjacent to **Write-seam
  nudge** but distinct: that one sits at a pipeline seam in Skill text and asks
  about recording a lesson; this one sits in a doc, triggers on editing a file,
  and asks which document owns the content.

## Acceptance criteria

- [ ] `docs/agents/writing.md` exists and states, positively and one line each,
      what every standing document owns, with `.seed/` records deferred to
      `docs/agents/issue-tracker.md` and `README.md` marked seedling-only.
- [ ] It carries the write-time question it exists to answer ("before writing a
      paragraph, which document owns it?") and a line inviting a consumer to add
      rows for their own documents.
- [ ] It states the vantage rule in one line and points at `/clean-english`.
- [ ] The manifest registration rule moved there from `CLAUDE.md`'s "Code quality
      gates" section, which no longer states it inline.
- [ ] `CLAUDE.md` carries exactly one pointer to it, leading with the file-path
      trigger, and is no longer than it is today.
- [ ] `/clean-english` gains the vantage rule alongside its existing rules.
- [ ] `docs/WORKFLOW.md`'s "It is not a reference for ..." clause is gone; its
      "read it top to bottom once" guidance stays.
- [ ] `CLAUDE.md`'s memory discriminator and `docs/agents/issue-tracker.md`'s
      `CONTEXT.md` cross-reference both survive unchanged.
- [ ] `docs/agents/writing.md` is registered in `scripts/lib/dist-manifest.mjs`,
      and `node --test scripts/lib/manifest-coverage.test.mjs` passes.
- [ ] `npm run lint`, `npm run test:scripts`, and
      `node scripts/check-skills-contract.mjs` all pass.
