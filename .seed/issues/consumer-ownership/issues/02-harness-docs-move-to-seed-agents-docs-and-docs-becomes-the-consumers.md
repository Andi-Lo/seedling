---
Title: Harness docs move to .seed/agents/docs and docs becomes the consumer's
Status: ready-for-agent
Blocked by: 01
---

## What to build

Seedling stops writing under `docs/` beyond `.gitkeep` stubs (ADR 0009). Every **Harness doc** —
the eight agent docs, `WORKFLOW.md`, and the explainer convention doc — moves to
`.seed/agents/docs/<name>.md`, same filenames, in seedling's own checkout and in what ships.
`docs/explainers/.gitkeep` joins `docs/adr/.gitkeep` as a `stub`-tier (`config`-class) entry so
both shelves exist from the first apply. `docs/agents/` and `docs/explainers/` leave
`MONITORED_DIRECTORIES`; `.seed/agents/docs/` joins it.

Every reference to a moved path changes **in the same commit** as the files, so no state has a
dangling pointer: the 26 links across 11 Skills, the rules file, `WORKFLOW.md` itself, hook and
tracker-script messages, ADRs, README, and the Skills contract's harness-coupling heuristic
(which names `docs/agents/` literally and must recognise the new path, or every doc-coupled Skill
silently stops counting as harness-coupled). The Skills contract is the red test: it validates
every Skill link against a real path.

The manifest-registration rule leaves the shipped surface: `writing.md`'s "Manifest registration"
section is deleted, the rule is stated in seedling-only text where the manifest is, and
`manifest-doc-parity` asserts against that statement instead of `writing.md`.
`quality-gate-hooks.md`'s caveat that restates the rule and points at the rules file's "Code
quality gates" section (which no longer carries it) is deleted with it.

Ticket 02 is blocked by 01 on purpose: shipping the move without retirement strands every
existing consumer with ten `harness` files at the old paths and no message.

Closes `.seed/issues/dist-distribution/issues/14-…` by reference in the closing commit — its two
questions resolve here (the rule leaves the shipped surface; cutting `dist-manifest.mjs` from
consumer trees is harness-node-modules' to decide).

## Acceptance criteria

- [ ] `npm run build` ships no file under `docs/` except `docs/adr/.gitkeep` and
      `docs/explainers/.gitkeep`, both `config`-class.
- [ ] Every former `docs/agents/*.md`, `docs/WORKFLOW.md`, and the explainer README ship at
      `.seed/agents/docs/<same name>` as `harness`-class.
- [ ] `MONITORED_DIRECTORIES` names `.seed/agents/docs` and not `docs/agents` or `docs/explainers`;
      `manifest-coverage` passes.
- [ ] `node scripts/check-skills-contract.mjs` passes with every Skill link resolving to the new
      paths, and a Skill linking only to `.seed/agents/docs/` still classifies as harness-coupled.
- [ ] `grep -r "docs/agents/" skills .claude/rules docs/WORKFLOW.md .seed/scripts .claude/hooks README.md`
      returns only references to a consumer's Project doc, never to a shipped file.
- [ ] `writing.md` contains no "Manifest registration" section; `manifest-doc-parity` passes
      against the rule's new seedling-side home; `quality-gate-hooks.md` no longer restates it.
- [ ] Applying the built dist to a scratch consumer that has the old `docs/agents/*.md` at their
      marker hash reports each as `removed` and leaves `docs/` holding only the stubs.
- [ ] The real-tree apply test asserts the new layout.
- [ ] `npm run test:scripts` passes.
