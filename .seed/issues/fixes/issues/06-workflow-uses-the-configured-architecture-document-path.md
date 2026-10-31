---
Title: Workflow uses the configured architecture document path
Status: done
Blocked by: none
---

## What to build

Use `docs.architecture` in `.seed/config.json` as the repository-relative architecture document path across implement, review, spec, explore, architecture, and document-architecture. The path may name any file in the repository, including a root file or a differently named documentation directory. An explicit configured path must exist when reading architecture guidance; report a configuration error rather than silently falling back. Without an override, read root `ARCHITECTURE.md` only if it exists and otherwise continue without architecture guidance. Document creation uses the configured destination, or root `ARCHITECTURE.md` without an override, and may create that file.

Root cause: workflow references name root `ARCHITECTURE.md`, while the document-architecture method defaults to `docs/ARCHITECTURE.md`. The shared guidance needs one resolution rule and the references need to use it. Delegated agents receive the resolved path or an explicit absence. Optional project additions under `docs/agents/` are read or searched only after checking their existence.

Keep the resolution rule in the agent instructions: these workflow commands are prompts, not executable architecture loaders. No new CLI or recursive discovery is needed. Confirm the shipped instruction bundle as the regression-test seam before writing tests.

## Acceptance criteria

- [x] Shared guidance defines the repository-relative `docs.architecture` override, optional root default, and explicit missing-override error.
- [x] Every architecture-consuming workflow reference uses the shared rule instead of assuming a fixed filename.
- [x] Document creation uses the same destination rule and distinguishes creation from reading a missing configured file.
- [x] Delegation passes the resolved architecture path or explicit absence to reviewers and implementers.
- [x] Optional project additions are checked for existence before reading or searching them.
- [x] Existing instruction-contract tests cover the rule and affected command pointers; both host bundles preserve the guidance.
- [x] Consumer documentation shows configuration with `docs/architecture.md` without requiring a specific directory name.

## Built

- No new files or executable entry points. The shared rule lives in `.claude/skills/seed/docs/instructions.md`, under Architecture document, and `.claude/rules/seedling.md` is generated from it.
- Implement, review, spec, explore, architecture, and document-architecture point to that rule; delegated briefs carry the resolved path or explicit absence.
- Existing contract seams in `scripts/lib/implement-batch-presence.test.mjs` and `scripts/lib/batch-review-presence.test.mjs` cover the shared rule and command pointers.
- `bin/sync.test.mjs` installs both hosts into a consumer fixture with `docs/architecture.md` and no root architecture file, verifies that config and consumer content remain intact, and checks both hosts' rules carry the override and missing-file policy.
- README documents the consumer setting. Optional project additions require existence checks before reading or searching.
- Verification: lint; script suite (946 passed, 1 skipped); installed-package suite (612 passed, 1 skipped). These checks verify the shipped prompts and installation, not a live model's execution of `/seed implement`.
