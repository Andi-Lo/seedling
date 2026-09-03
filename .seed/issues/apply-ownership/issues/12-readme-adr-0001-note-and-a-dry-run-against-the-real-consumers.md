---
Title: README, ADR 0001 note, and a dry run against the real consumers
Status: done
Blocked by: 07, 08, 11
---

## What to build

The feature's closing pass: the docs say what apply now does, in the vocabulary it now prints, and a dry run against the real consumers confirms the report reads as intended before a release ships it.

- The README's "Updating later" section is rewritten around the report vocabulary (`created`, `updated`, `overwrote`, `merged`, `conflict`, `collision`, `kept`, `default-changed`, `repaired`) and the three commands (`diff`, `apply --force`/`--interactive`, `backfill-base`), plus the `migrate claude-md` follow-up. The manual recovery recipe — "copy the file verbatim out of `node_modules/seedling`" — is gone along with the need for it, and the broken-import guard's message no longer points at it.
- The distribution ADR gets a dated narrowing note, as ticket 31 of harness-hardening already added once: its consequence that "consumers who heavily customise a seedling-owned file lose automatic updates" is false for harness-class files (they never had a legitimate customisation) and true only for merge-class conflicts, now with a way out.
- A `--dry-run` of the feature branch against velato and drafty (the two consumers pinned to `v2.5.0`) is run and its report recorded in this ticket's comments: every line should be one of the fixed vocabulary, every `collision`/`conflict`/`default-changed` line should carry its next action, and the config-file noise the spec measured (10 of 16, 7 of 8) should be gone. If either report surprises, that is a finding for a new ticket, not a fix folded in here.

## Acceptance criteria

- [x] "Updating later" in the README documents each report outcome and the command that resolves it, and no longer contains the copy-out-of-`node_modules` recipe; the README-heading parity test still passes against the guard's message
- [x] The distribution ADR carries a dated note narrowing its customisation consequence to merge-class conflicts and pointing at this feature's spec
- [x] `docs/agents/writing.md`'s manifest paragraph names the ownership class as part of registering a new file, and the manifest-doc-parity test passes
- [x] The dry-run reports for velato and drafty are pasted into this ticket's comments, and every line in them starts with one of the fixed vocabulary tokens
- [x] `npm run test:scripts`, `npm run lint`, and `npm run format:check` pass

## Comments

Dry run of this branch's `bin/seedling.mjs apply --dry-run` against the two real consumers pinned to a seedling git-URL dependency, read-only (nothing written, no `npm install`, no `backfill-base`, no `migrate` run there).

Outcome counts:

- velato (`v2.5.1`): 108 updated, 69 repaired, 13 kept, 2 collision, 2 conflict, 1 created, 1 default-changed, 1 merged (package.json)
- drafty (`v2.5.0`): 116 updated, 59 repaired, 13 kept, 4 created, 2 conflict, 2 default-changed, 1 overwrote, 1 merged (package.json)

Every line in both reports starts with a fixed-vocabulary token; no `skipped` line appears in either. Both `collision` lines and both `conflict` lines in each report carry their next action inline, as do all `default-changed` lines.

## velato

```
Dry run — nothing was written.

created         .claude/rules/seedling.md
updated         .claude/settings.json
updated         .claude/skills/ask-matt/agents/openai.yaml
updated         .claude/skills/ask-matt/PHASE-BOUNDARIES.md
updated         .claude/skills/ask-matt/SKILL.md
updated         .claude/skills/clean-code/SKILL.md
updated         .claude/skills/clean-english/RULES.md
updated         .claude/skills/clean-english/SKILL.md
updated         .claude/skills/code-comments/SKILL.md
updated         .claude/skills/code-review/agents/openai.yaml
updated         .claude/skills/code-review/SKILL.md
updated         .claude/skills/codebase-design/agents/openai.yaml
updated         .claude/skills/codebase-design/DEEPENING.md
updated         .claude/skills/codebase-design/DESIGN-IT-TWICE.md
updated         .claude/skills/codebase-design/SKILL.md
updated         .claude/skills/create-readme/SKILL.md
updated         .claude/skills/diagnosing-bugs/agents/openai.yaml
updated         .claude/skills/diagnosing-bugs/scripts/hitl-loop.template.sh
updated         .claude/skills/diagnosing-bugs/SKILL.md
updated         .claude/skills/document-architecture/SKILL.md
updated         .claude/skills/document-architecture/TEMPLATE.md
updated         .claude/skills/domain-modeling/ADR-FORMAT.md
updated         .claude/skills/domain-modeling/agents/openai.yaml
updated         .claude/skills/domain-modeling/CONTEXT-FORMAT.md
updated         .claude/skills/domain-modeling/SKILL.md
updated         .claude/skills/explain/SKILL.md
updated         .claude/skills/explain/TEACHING-PRINCIPLES.md
updated         .claude/skills/explore-spec/agents/openai.yaml
updated         .claude/skills/explore-spec/references/spec-template.md
updated         .claude/skills/explore-spec/references/ticket-template.md
updated         .claude/skills/explore-spec/SKILL.md
updated         .claude/skills/fix/SKILL.md
updated         .claude/skills/grill-me/agents/openai.yaml
updated         .claude/skills/grill-me/SKILL.md
updated         .claude/skills/grill-with-docs/ADR-FORMAT.md
updated         .claude/skills/grill-with-docs/agents/openai.yaml
updated         .claude/skills/grill-with-docs/CONTEXT-FORMAT.md
updated         .claude/skills/grill-with-docs/SKILL.md
updated         .claude/skills/grilling/agents/openai.yaml
updated         .claude/skills/grilling/SKILL.md
updated         .claude/skills/handoff/agents/openai.yaml
updated         .claude/skills/handoff/SKILL.md
updated         .claude/skills/implement/agents/openai.yaml
updated         .claude/skills/implement/SKILL.md
updated         .claude/skills/improve-codebase-architecture/agents/openai.yaml
updated         .claude/skills/improve-codebase-architecture/HTML-REPORT.md
updated         .claude/skills/improve-codebase-architecture/SKILL.md
updated         .claude/skills/LICENSE
updated         .claude/skills/mcp-builder/LICENSE.txt
updated         .claude/skills/mcp-builder/reference/evaluation.md
updated         .claude/skills/mcp-builder/reference/mcp_best_practices.md
updated         .claude/skills/mcp-builder/reference/node_mcp_server.md
updated         .claude/skills/mcp-builder/reference/python_mcp_server.md
updated         .claude/skills/mcp-builder/scripts/connections.py
updated         .claude/skills/mcp-builder/scripts/evaluation.py
updated         .claude/skills/mcp-builder/scripts/example_evaluation.xml
updated         .claude/skills/mcp-builder/scripts/requirements.txt
updated         .claude/skills/mcp-builder/SKILL.md
updated         .claude/skills/orchestrate/SKILL.md
updated         .claude/skills/pr-summary/assets/PR-TEMPLATE.md
updated         .claude/skills/pr-summary/SKILL.md
updated         .claude/skills/prototype/agents/openai.yaml
updated         .claude/skills/prototype/LOGIC.md
updated         .claude/skills/prototype/SKILL.md
updated         .claude/skills/prototype/UI.md
updated         .claude/skills/remember/SKILL.md
updated         .claude/skills/research/agents/openai.yaml
updated         .claude/skills/research/SKILL.md
updated         .claude/skills/resolving-merge-conflicts/agents/openai.yaml
updated         .claude/skills/resolving-merge-conflicts/SKILL.md
updated         .claude/skills/security-audit/SKILL.md
updated         .claude/skills/skill-reviewer-and-enhancer/assets/review-report-template.md
updated         .claude/skills/skill-reviewer-and-enhancer/references/anthropic-skill-standards.md
updated         .claude/skills/skill-reviewer-and-enhancer/scripts/apply-fixes.mjs
updated         .claude/skills/skill-reviewer-and-enhancer/scripts/validate-skill.mjs
updated         .claude/skills/skill-reviewer-and-enhancer/SKILL.md
updated         .claude/skills/tdd/agents/openai.yaml
updated         .claude/skills/tdd/mocking.md
updated         .claude/skills/tdd/SKILL.md
updated         .claude/skills/tdd/tests.md
updated         .claude/skills/teach/agents/openai.yaml
updated         .claude/skills/teach/GLOSSARY-FORMAT.md
updated         .claude/skills/teach/LEARNING-RECORD-FORMAT.md
updated         .claude/skills/teach/MISSION-FORMAT.md
updated         .claude/skills/teach/RESOURCES-FORMAT.md
updated         .claude/skills/teach/SKILL.md
updated         .claude/skills/to-questionnaire/agents/openai.yaml
updated         .claude/skills/to-questionnaire/SKILL.md
updated         .claude/skills/to-spec/agents/openai.yaml
updated         .claude/skills/to-spec/SKILL.md
updated         .claude/skills/to-tickets/agents/openai.yaml
updated         .claude/skills/to-tickets/SKILL.md
updated         .claude/skills/triage/AGENT-BRIEF.md
updated         .claude/skills/triage/agents/openai.yaml
updated         .claude/skills/triage/OUT-OF-SCOPE.md
updated         .claude/skills/triage/SKILL.md
updated         .claude/skills/wayfinder/agents/openai.yaml
updated         .claude/skills/wayfinder/SKILL.md
updated         .claude/skills/wizard/agents/openai.yaml
updated         .claude/skills/wizard/SKILL.md
updated         .claude/skills/wizard/template.sh
updated         .claude/skills/write-a-skill/SKILL.md
updated         .claude/skills/writing-for-agents/agents/openai.yaml
updated         .claude/skills/writing-for-agents/SKILL-MECHANICS.md
updated         .claude/skills/writing-for-agents/SKILL.md
updated         docs/agents/tracker-internals.md
updated         docs/agents/writing.md
updated         scripts/lib/dist-build.mjs
updated         scripts/lib/dist-manifest.mjs
repaired        .claude/hooks/bash-noise-trim.mjs  (already current — version marker resynced)
repaired        .claude/hooks/env-block.mjs  (already current — version marker resynced)
repaired        .claude/hooks/format-and-index.mjs  (already current — version marker resynced)
repaired        .claude/hooks/lib/bash-noise-trim.mjs  (already current — version marker resynced)
repaired        .claude/hooks/lib/env-block.mjs  (already current — version marker resynced)
repaired        .claude/hooks/lib/foreign-claim.mjs  (already current — version marker resynced)
repaired        .claude/hooks/lib/format-and-index.mjs  (already current — version marker resynced)
repaired        .claude/hooks/lib/install-dependencies.mjs  (already current — version marker resynced)
repaired        .claude/hooks/lib/paths.mjs  (already current — version marker resynced)
repaired        .claude/hooks/lib/quality-gate-decision.mjs  (already current — version marker resynced)
repaired        .claude/hooks/lib/quality-gate-executor.mjs  (already current — version marker resynced)
repaired        .claude/hooks/lib/quality-gate-runner.mjs  (already current — version marker resynced)
repaired        .claude/hooks/lib/read-stdin.mjs  (already current — version marker resynced)
repaired        .claude/hooks/lib/regen-index-after-merge.mjs  (already current — version marker resynced)
repaired        .claude/hooks/lib/regen-index.mjs  (already current — version marker resynced)
repaired        .claude/hooks/lib/report-gate-failure.mjs  (already current — version marker resynced)
repaired        .claude/hooks/lib/session-start.mjs  (already current — version marker resynced)
repaired        .claude/hooks/lib/session-store.mjs  (already current — version marker resynced)
repaired        .claude/hooks/lib/ticket-creation-guard.mjs  (already current — version marker resynced)
repaired        .claude/hooks/regen-index-after-merge.mjs  (already current — version marker resynced)
repaired        .claude/hooks/report-gate-failure.mjs  (already current — version marker resynced)
repaired        .claude/hooks/run-quality-gate.mjs  (already current — version marker resynced)
repaired        .claude/hooks/session-start.mjs  (already current — version marker resynced)
repaired        .claude/hooks/subagent-start.mjs  (already current — version marker resynced)
repaired        .claude/hooks/ticket-creation-guard.mjs  (already current — version marker resynced)
repaired        .seed/scripts/lib/seed-close.mjs  (already current — version marker resynced)
repaired        .seed/scripts/lib/seed-git.mjs  (already current — version marker resynced)
repaired        .seed/scripts/lib/seed-index.mjs  (already current — version marker resynced)
repaired        .seed/scripts/lib/seed-memory-digest.mjs  (already current — version marker resynced)
repaired        .seed/scripts/lib/seed-memory-state.mjs  (already current — version marker resynced)
repaired        .seed/scripts/lib/seed-memory-validate.mjs  (already current — version marker resynced)
repaired        .seed/scripts/lib/seed-session.mjs  (already current — version marker resynced)
repaired        .seed/scripts/lib/seed-start.mjs  (already current — version marker resynced)
repaired        .seed/scripts/lib/seed-ticket.mjs  (already current — version marker resynced)
repaired        .seed/scripts/lib/seed-tracker.mjs  (already current — version marker resynced)
repaired        .seed/scripts/seed-check-ticket-hook.mjs  (already current — version marker resynced)
repaired        .seed/scripts/seed-check-ticket.mjs  (already current — version marker resynced)
repaired        .seed/scripts/seed-close.mjs  (already current — version marker resynced)
repaired        .seed/scripts/seed-draft.mjs  (already current — version marker resynced)
repaired        .seed/scripts/seed-index.mjs  (already current — version marker resynced)
repaired        .seed/scripts/seed-memory-state.mjs  (already current — version marker resynced)
repaired        .seed/scripts/seed-new-issue.mjs  (already current — version marker resynced)
repaired        .seed/scripts/seed-remember.mjs  (already current — version marker resynced)
repaired        .seed/scripts/seed-session-hook.mjs  (already current — version marker resynced)
repaired        .seed/scripts/seed-start.mjs  (already current — version marker resynced)
repaired        .seed/scripts/seed-validate-issues.mjs  (already current — version marker resynced)
repaired        .seed/scripts/seed-validate-memory.mjs  (already current — version marker resynced)
repaired        .seed/ui/generator.mjs  (already current — version marker resynced)
repaired        .seed/ui/public/app.js  (already current — version marker resynced)
repaired        .seed/ui/public/index.html  (already current — version marker resynced)
repaired        .seed/ui/public/localStorage.js  (already current — version marker resynced)
repaired        .seed/ui/public/logic.js  (already current — version marker resynced)
repaired        .seed/ui/public/style.css  (already current — version marker resynced)
repaired        .seed/ui/server.mjs  (already current — version marker resynced)
repaired        docs/agents/domain.md  (already current — version marker resynced)
repaired        docs/agents/issue-tracker.md  (already current — version marker resynced)
repaired        docs/agents/memory.md  (already current — version marker resynced)
repaired        docs/agents/triage-labels.md  (already current — version marker resynced)
repaired        docs/agents/wayfinding.md  (already current — version marker resynced)
repaired        docs/explainers/README.md  (already current — version marker resynced)
repaired        docs/WORKFLOW.md  (already current — version marker resynced)
repaired        scripts/check-skills-contract.mjs  (already current — version marker resynced)
repaired        scripts/lib/reap.mjs  (already current — version marker resynced)
repaired        scripts/lib/release.mjs  (already current — version marker resynced)
repaired        scripts/lib/setup.mjs  (already current — version marker resynced)
repaired        scripts/lib/skills-contract.mjs  (already current — version marker resynced)
repaired        scripts/lib/sync-default-branch.mjs  (already current — version marker resynced)
repaired        scripts/reap.mjs  (already current — version marker resynced)
repaired        scripts/sync-default-branch.mjs  (already current — version marker resynced)
kept            .claude/hooks/lib/quality-gate-steps.mjs  (consumer-owned — apply never writes it once it's there)
kept            .claude/launch.json  (consumer-owned — apply never writes it once it's there)
kept            .env.example  (consumer-owned — apply never writes it once it's there)
kept            .gitattributes  (consumer-owned — apply never writes it once it's there)
kept            .nvmrc  (consumer-owned — apply never writes it once it's there)
kept            .prettierrc.json  (consumer-owned — apply never writes it once it's there)
kept            .seed/issues/.gitkeep  (consumer-owned — apply never writes it once it's there)
kept            .seed/memory/state.json  (consumer-owned — apply never writes it once it's there)
kept            .seed/ui/public/data.json  (consumer-owned — apply never writes it once it's there)
kept            CLAUDE.md  (consumer-owned — apply never writes it once it's there)
kept            CONTEXT.md  (consumer-owned — apply never writes it once it's there)
kept            docs/adr/.gitkeep  (consumer-owned — apply never writes it once it's there)
kept            eslint.config.js  (consumer-owned — apply never writes it once it's there)
default-changed CLAUDE.md  (seedling's shipped default moved since you got this file — see: seedling diff CLAUDE.md)
collision       docs/agents/quality-gate-hooks.md  (exists in your tree, not tracked by seedling — run "seedling apply --force docs/agents/quality-gate-hooks.md" if it's seedling's file, "seedling apply --interactive" to decide with the diff in front of you, or rename yours if it isn't)
collision       scripts/setup.mjs  (exists in your tree, not tracked by seedling — run "seedling apply --force scripts/setup.mjs" if it's seedling's file, "seedling apply --interactive" to decide with the diff in front of you, or rename yours if it isn't)
conflict        .gitignore  (only a two-way diff was possible, no stored base — see .seedling/conflicts/.gitignore, resolve there and re-apply, run "seedling apply --force .gitignore" to take the incoming version, or "seedling apply --interactive" to decide with the diff in front of you)
conflict        .prettierignore  (only a two-way diff was possible, no stored base — see .seedling/conflicts/.prettierignore, resolve there and re-apply, run "seedling apply --force .prettierignore" to take the incoming version, or "seedling apply --interactive" to decide with the diff in front of you)
merged   package.json (scripts/devDependencies)

2 file(s) collided — present in your tree but never recorded by seedling.

2 file(s) conflicted — see the note on each line above to resolve.

CLAUDE.md still contains seedling's section headings from an earlier release, now duplicated by .claude/rules/seedling.md — run "seedling migrate claude-md" to remove them.
```

## drafty

```
Dry run — nothing was written.

created         .claude/hooks/lib/install-dependencies.mjs
created         .claude/rules/seedling.md
created         docs/agents/tracker-internals.md
created         docs/agents/wayfinding.md
updated         .claude/hooks/lib/session-start.mjs
updated         .claude/hooks/session-start.mjs
updated         .claude/hooks/subagent-start.mjs
updated         .claude/settings.json
updated         .claude/skills/ask-matt/agents/openai.yaml
updated         .claude/skills/ask-matt/PHASE-BOUNDARIES.md
updated         .claude/skills/ask-matt/SKILL.md
updated         .claude/skills/clean-code/SKILL.md
updated         .claude/skills/clean-english/RULES.md
updated         .claude/skills/clean-english/SKILL.md
updated         .claude/skills/code-comments/SKILL.md
updated         .claude/skills/code-review/agents/openai.yaml
updated         .claude/skills/code-review/SKILL.md
updated         .claude/skills/codebase-design/agents/openai.yaml
updated         .claude/skills/codebase-design/DEEPENING.md
updated         .claude/skills/codebase-design/DESIGN-IT-TWICE.md
updated         .claude/skills/codebase-design/SKILL.md
updated         .claude/skills/create-readme/SKILL.md
updated         .claude/skills/diagnosing-bugs/agents/openai.yaml
updated         .claude/skills/diagnosing-bugs/scripts/hitl-loop.template.sh
updated         .claude/skills/diagnosing-bugs/SKILL.md
updated         .claude/skills/document-architecture/SKILL.md
updated         .claude/skills/document-architecture/TEMPLATE.md
updated         .claude/skills/domain-modeling/ADR-FORMAT.md
updated         .claude/skills/domain-modeling/agents/openai.yaml
updated         .claude/skills/domain-modeling/CONTEXT-FORMAT.md
updated         .claude/skills/domain-modeling/SKILL.md
updated         .claude/skills/explain/SKILL.md
updated         .claude/skills/explain/TEACHING-PRINCIPLES.md
updated         .claude/skills/explore-spec/agents/openai.yaml
updated         .claude/skills/explore-spec/references/spec-template.md
updated         .claude/skills/explore-spec/references/ticket-template.md
updated         .claude/skills/explore-spec/SKILL.md
updated         .claude/skills/fix/SKILL.md
updated         .claude/skills/grill-me/agents/openai.yaml
updated         .claude/skills/grill-me/SKILL.md
updated         .claude/skills/grill-with-docs/ADR-FORMAT.md
updated         .claude/skills/grill-with-docs/agents/openai.yaml
updated         .claude/skills/grill-with-docs/CONTEXT-FORMAT.md
updated         .claude/skills/grill-with-docs/SKILL.md
updated         .claude/skills/grilling/agents/openai.yaml
updated         .claude/skills/grilling/SKILL.md
updated         .claude/skills/handoff/agents/openai.yaml
updated         .claude/skills/handoff/SKILL.md
updated         .claude/skills/implement/agents/openai.yaml
updated         .claude/skills/implement/SKILL.md
updated         .claude/skills/improve-codebase-architecture/agents/openai.yaml
updated         .claude/skills/improve-codebase-architecture/HTML-REPORT.md
updated         .claude/skills/improve-codebase-architecture/SKILL.md
updated         .claude/skills/LICENSE
updated         .claude/skills/mcp-builder/LICENSE.txt
updated         .claude/skills/mcp-builder/reference/evaluation.md
updated         .claude/skills/mcp-builder/reference/mcp_best_practices.md
updated         .claude/skills/mcp-builder/reference/node_mcp_server.md
updated         .claude/skills/mcp-builder/reference/python_mcp_server.md
updated         .claude/skills/mcp-builder/scripts/connections.py
updated         .claude/skills/mcp-builder/scripts/evaluation.py
updated         .claude/skills/mcp-builder/scripts/example_evaluation.xml
updated         .claude/skills/mcp-builder/scripts/requirements.txt
updated         .claude/skills/mcp-builder/SKILL.md
updated         .claude/skills/orchestrate/SKILL.md
updated         .claude/skills/pr-summary/assets/PR-TEMPLATE.md
updated         .claude/skills/pr-summary/SKILL.md
updated         .claude/skills/prototype/agents/openai.yaml
updated         .claude/skills/prototype/LOGIC.md
updated         .claude/skills/prototype/SKILL.md
updated         .claude/skills/prototype/UI.md
updated         .claude/skills/remember/SKILL.md
updated         .claude/skills/research/agents/openai.yaml
updated         .claude/skills/research/SKILL.md
updated         .claude/skills/resolving-merge-conflicts/agents/openai.yaml
updated         .claude/skills/resolving-merge-conflicts/SKILL.md
updated         .claude/skills/security-audit/SKILL.md
updated         .claude/skills/skill-reviewer-and-enhancer/assets/review-report-template.md
updated         .claude/skills/skill-reviewer-and-enhancer/references/anthropic-skill-standards.md
updated         .claude/skills/skill-reviewer-and-enhancer/scripts/apply-fixes.mjs
updated         .claude/skills/skill-reviewer-and-enhancer/scripts/validate-skill.mjs
updated         .claude/skills/skill-reviewer-and-enhancer/SKILL.md
updated         .claude/skills/tdd/agents/openai.yaml
updated         .claude/skills/tdd/mocking.md
updated         .claude/skills/tdd/SKILL.md
updated         .claude/skills/tdd/tests.md
updated         .claude/skills/teach/agents/openai.yaml
updated         .claude/skills/teach/GLOSSARY-FORMAT.md
updated         .claude/skills/teach/LEARNING-RECORD-FORMAT.md
updated         .claude/skills/teach/MISSION-FORMAT.md
updated         .claude/skills/teach/RESOURCES-FORMAT.md
updated         .claude/skills/teach/SKILL.md
updated         .claude/skills/to-questionnaire/agents/openai.yaml
updated         .claude/skills/to-questionnaire/SKILL.md
updated         .claude/skills/to-spec/agents/openai.yaml
updated         .claude/skills/to-spec/SKILL.md
updated         .claude/skills/to-tickets/agents/openai.yaml
updated         .claude/skills/to-tickets/SKILL.md
updated         .claude/skills/triage/AGENT-BRIEF.md
updated         .claude/skills/triage/agents/openai.yaml
updated         .claude/skills/triage/OUT-OF-SCOPE.md
updated         .claude/skills/triage/SKILL.md
updated         .claude/skills/wayfinder/agents/openai.yaml
updated         .claude/skills/wayfinder/SKILL.md
updated         .claude/skills/wizard/agents/openai.yaml
updated         .claude/skills/wizard/SKILL.md
updated         .claude/skills/wizard/template.sh
updated         .claude/skills/write-a-skill/SKILL.md
updated         .claude/skills/writing-for-agents/agents/openai.yaml
updated         .claude/skills/writing-for-agents/SKILL-MECHANICS.md
updated         .claude/skills/writing-for-agents/SKILL.md
updated         .seed/scripts/seed-draft.mjs
updated         .seed/scripts/seed-new-issue.mjs
updated         docs/agents/issue-tracker.md
updated         docs/agents/quality-gate-hooks.md
updated         docs/agents/triage-labels.md
updated         docs/agents/writing.md
updated         scripts/lib/dist-build.mjs
updated         scripts/lib/dist-manifest.mjs
updated         scripts/lib/skills-contract.mjs
repaired        .claude/hooks/bash-noise-trim.mjs  (already current — version marker resynced)
repaired        .claude/hooks/env-block.mjs  (already current — version marker resynced)
repaired        .claude/hooks/format-and-index.mjs  (already current — version marker resynced)
repaired        .claude/hooks/lib/bash-noise-trim.mjs  (already current — version marker resynced)
repaired        .claude/hooks/lib/env-block.mjs  (already current — version marker resynced)
repaired        .claude/hooks/lib/foreign-claim.mjs  (already current — version marker resynced)
repaired        .claude/hooks/lib/format-and-index.mjs  (already current — version marker resynced)
repaired        .claude/hooks/lib/paths.mjs  (already current — version marker resynced)
repaired        .claude/hooks/lib/quality-gate-decision.mjs  (already current — version marker resynced)
repaired        .claude/hooks/lib/quality-gate-executor.mjs  (already current — version marker resynced)
repaired        .claude/hooks/lib/quality-gate-runner.mjs  (already current — version marker resynced)
repaired        .claude/hooks/lib/read-stdin.mjs  (already current — version marker resynced)
repaired        .claude/hooks/lib/regen-index-after-merge.mjs  (already current — version marker resynced)
repaired        .claude/hooks/lib/regen-index.mjs  (already current — version marker resynced)
repaired        .claude/hooks/lib/report-gate-failure.mjs  (already current — version marker resynced)
repaired        .claude/hooks/lib/session-store.mjs  (already current — version marker resynced)
repaired        .claude/hooks/lib/ticket-creation-guard.mjs  (already current — version marker resynced)
repaired        .claude/hooks/regen-index-after-merge.mjs  (already current — version marker resynced)
repaired        .claude/hooks/report-gate-failure.mjs  (already current — version marker resynced)
repaired        .claude/hooks/run-quality-gate.mjs  (already current — version marker resynced)
repaired        .claude/hooks/ticket-creation-guard.mjs  (already current — version marker resynced)
repaired        .seed/scripts/lib/seed-close.mjs  (already current — version marker resynced)
repaired        .seed/scripts/lib/seed-git.mjs  (already current — version marker resynced)
repaired        .seed/scripts/lib/seed-index.mjs  (already current — version marker resynced)
repaired        .seed/scripts/lib/seed-memory-digest.mjs  (already current — version marker resynced)
repaired        .seed/scripts/lib/seed-memory-state.mjs  (already current — version marker resynced)
repaired        .seed/scripts/lib/seed-memory-validate.mjs  (already current — version marker resynced)
repaired        .seed/scripts/lib/seed-session.mjs  (already current — version marker resynced)
repaired        .seed/scripts/lib/seed-start.mjs  (already current — version marker resynced)
repaired        .seed/scripts/lib/seed-ticket.mjs  (already current — version marker resynced)
repaired        .seed/scripts/lib/seed-tracker.mjs  (already current — version marker resynced)
repaired        .seed/scripts/seed-check-ticket-hook.mjs  (already current — version marker resynced)
repaired        .seed/scripts/seed-check-ticket.mjs  (already current — version marker resynced)
repaired        .seed/scripts/seed-close.mjs  (already current — version marker resynced)
repaired        .seed/scripts/seed-index.mjs  (already current — version marker resynced)
repaired        .seed/scripts/seed-memory-state.mjs  (already current — version marker resynced)
repaired        .seed/scripts/seed-remember.mjs  (already current — version marker resynced)
repaired        .seed/scripts/seed-session-hook.mjs  (already current — version marker resynced)
repaired        .seed/scripts/seed-start.mjs  (already current — version marker resynced)
repaired        .seed/scripts/seed-validate-issues.mjs  (already current — version marker resynced)
repaired        .seed/scripts/seed-validate-memory.mjs  (already current — version marker resynced)
repaired        .seed/ui/generator.mjs  (already current — version marker resynced)
repaired        .seed/ui/public/app.js  (already current — version marker resynced)
repaired        .seed/ui/public/index.html  (already current — version marker resynced)
repaired        .seed/ui/public/localStorage.js  (already current — version marker resynced)
repaired        .seed/ui/public/logic.js  (already current — version marker resynced)
repaired        .seed/ui/public/style.css  (already current — version marker resynced)
repaired        .seed/ui/server.mjs  (already current — version marker resynced)
repaired        docs/agents/domain.md  (already current — version marker resynced)
repaired        docs/agents/memory.md  (already current — version marker resynced)
repaired        docs/explainers/README.md  (already current — version marker resynced)
repaired        docs/WORKFLOW.md  (already current — version marker resynced)
repaired        scripts/lib/reap.mjs  (already current — version marker resynced)
repaired        scripts/lib/release.mjs  (already current — version marker resynced)
repaired        scripts/lib/setup.mjs  (already current — version marker resynced)
repaired        scripts/lib/sync-default-branch.mjs  (already current — version marker resynced)
repaired        scripts/reap.mjs  (already current — version marker resynced)
repaired        scripts/setup.mjs  (already current — version marker resynced)
repaired        scripts/sync-default-branch.mjs  (already current — version marker resynced)
kept            .claude/hooks/lib/quality-gate-steps.mjs  (consumer-owned — apply never writes it once it's there)
kept            .claude/launch.json  (consumer-owned — apply never writes it once it's there)
kept            .env.example  (consumer-owned — apply never writes it once it's there)
kept            .gitattributes  (consumer-owned — apply never writes it once it's there)
kept            .nvmrc  (consumer-owned — apply never writes it once it's there)
kept            .prettierrc.json  (consumer-owned — apply never writes it once it's there)
kept            .seed/issues/.gitkeep  (consumer-owned — apply never writes it once it's there)
kept            .seed/memory/state.json  (consumer-owned — apply never writes it once it's there)
kept            .seed/ui/public/data.json  (consumer-owned — apply never writes it once it's there)
kept            CLAUDE.md  (consumer-owned — apply never writes it once it's there)
kept            CONTEXT.md  (consumer-owned — apply never writes it once it's there)
kept            docs/adr/.gitkeep  (consumer-owned — apply never writes it once it's there)
kept            eslint.config.js  (consumer-owned — apply never writes it once it's there)
default-changed CLAUDE.md  (seedling's shipped default moved since you got this file — see: seedling diff CLAUDE.md)
default-changed eslint.config.js  (seedling's shipped default moved since you got this file — see: seedling diff eslint.config.js)
overwrote       scripts/check-skills-contract.mjs  (locally edited — the incoming version won; move your change upstream instead)
conflict        .gitignore  (only a two-way diff was possible, no stored base — see .seedling/conflicts/.gitignore, resolve there and re-apply, run "seedling apply --force .gitignore" to take the incoming version, or "seedling apply --interactive" to decide with the diff in front of you)
conflict        .prettierignore  (see .seedling/conflicts/.prettierignore, resolve there and re-apply, run "seedling apply --force .prettierignore" to take the incoming version, or "seedling apply --interactive" to decide with the diff in front of you)
merged   package.json (scripts/devDependencies)

2 file(s) conflicted — see the note on each line above to resolve.

CLAUDE.md still contains seedling's section headings from an earlier release, now duplicated by .claude/rules/seedling.md — run "seedling migrate claude-md" to remove them.
```

## Notes

Both runs were `--dry-run` against the consumers' current trees; nothing was written, and no `npm install`, `backfill-base`, or `migrate` command was run there. velato's `.seedling-version` shows it's actually pinned to `v2.5.1` (applied 2026-09-03), not the `v2.5.0` this ticket expected — a pre-existing state, not something this dry run changed.

Pre-existing findings surfaced by the dry run, not fixed here (per the ticket's scope):

- velato's `scripts/setup.mjs` and `docs/agents/quality-gate-hooks.md` report as `collision` — files already in velato's tree that seedling has never recorded. This is the namespace-collision case the spec's Problem Statement already named (item 3); the dry run confirms the new collision outcome surfaces it correctly rather than silently skipping it.
- Both consumers' `.gitignore` and `.prettierignore` land as `conflict` with only a two-way diff (no stored base) — expected for files predating the base store; `backfill-base` is the documented way out.
- drafty's `scripts/check-skills-contract.mjs` reports `overwrote` — its local fix-forward patch (spec item 4) is now overwritten by the incoming version, which is the intended behavior for a harness-class file.
