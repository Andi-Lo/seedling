// Seedling's, overwritten on every apply -- local edits are lost. Project changes go to CLAUDE.md.
/**
 * The manifest describing what `buildDist` ships into `dist/`.
 * See docs/adr/0001-distribution-via-git-url-dependency.md and .seed/issues/dist-distribution/spec.md,
 * and .seed/issues/apply-ownership/spec.md for the ownership classes below.
 *
 * Manifest registration: adding a file under `.claude/rules/`, `scripts/`, or `.seed/memory/`?
 * Register it here as part of the same change -- `copy` ships it to consumer projects, `exclude` records
 * why it stays here. A `copy` entry also needs an ownership class (`harness`, `config`, or
 * `merge` -- see `.seed/issues/apply-ownership/spec.md`); it defaults to `harness`, so only a
 * consumer-owned or shared file needs an explicit override via `CONFIG_OVERRIDES`/
 * `MERGE_OVERRIDES` below. A file in neither list fails `manifest-coverage.test.mjs`, and a
 * `copy` entry with no resolvable class fails alongside it; both run last in the `Stop` gate,
 * after `seed:close` has already committed. This statement lives here, not in a doc a consumer
 * owns, because the rule is about this file's own shape -- `manifest-doc-parity.test.mjs`
 * asserts against it directly.
 *
 * `copy`/`stub`/`merge` are maintained by hand: a new generic tooling file must be added to
 * `copy` (or `stub`) here, or it silently won't ship. `exclude` closes that gap for files
 * under the tool/script/doc directories specifically -- scripts/lib/manifest-coverage.test.mjs
 * fails the build if a file there is in neither list, so a forgotten entry is a red test
 * instead of a silent no-op.
 *
 * `directories` ships a whole tree as one line instead of hand-listing every file in it. It is
 * empty: the Skills that shipped through it are the Seed bundle, which `sync` installs. Every
 * tier is an explicit list.
 *
 * `classes` says who owns each shipped path (see CONTEXT.md's Ownership class entry):
 * `harness` (seedling-owned), `config` (consumer-owned), `merge` (both, three-way merged),
 * or `package` (`package.json`'s dedicated key-merge). It defaults every `copy` entry to
 * `harness` and every `stub` entry to `config` -- a stub is a `config` file whose content
 * happens to live here instead of a source file, the `.gitkeep` blanks included, decided
 * deliberately rather than left to fall out of the shipping mechanism -- then applies
 * `CONFIG_OVERRIDES`/`MERGE_OVERRIDES` for the paths that don't fit their tier's default.
 * Both override sets exist because a path's shipping tier (how `buildDist` gets its bytes
 * into `dist/`) and its ownership class (what `applyDist` may do to it once there) are
 * independent questions -- `.gitignore` ships from `stub` but is `merge`-class, `CLAUDE.md`
 * ships from `copy` but is `config`-class. `directories` entries carry their own `class`
 * since they ship whole trees rather than individually-listed paths. `dist-build.mjs`'s
 * `ownershipClass` looks a path's class up here; `manifest-coverage.test.mjs` fails the
 * build if a shipped path resolves to none or to more than one.
 *
 * Two entries below -- `.prettierignore` (`merge`-class, via `MERGE_OVERRIDES`) and
 * `eslint.config.js` (`config`-class, via `CONFIG_OVERRIDES`) -- need content that differs
 * between what this repo applies to itself (it's the harness's own source, so it formats/lints
 * every harness path) and what it ships (every harness path pre-ignored, so a consumer's
 * formatter/linter can never turn one into a phantom local edit — see
 * .seed/issues/apply-ownership/spec.md, "Harness paths are formatter-ignored by default"). Of
 * the ways to hold two different contents for one shipped path, `dist-build.mjs`'s `buildDist`
 * transforms the copied bytes at build time (`harnessIgnorePatterns`, `buildPrettierIgnoreContent`,
 * `applyEslintHarnessIgnores`) rather than holding the shipped content here like the `stub` tier
 * does: unlike `.gitignore`, neither file is npm-packlist-stripped, so there's no packaging gap
 * to fill with manifest-held content, and a build-time transform keeps one real source file per
 * path instead of two copies (one here, one on disk) that could drift against each other.
 */
// The directories where a hand-listed flat tier is the shipping mechanism. manifest-coverage.test.mjs
// fails when a tracked file here reaches neither `copy` nor `exclude`, and manifest-doc-parity.test.mjs
// fails when one of these directories goes unnamed in this file's own registration rule above.
export const MONITORED_DIRECTORIES = ['.claude/rules', 'scripts', '.seed/memory'];

// Copy-tier paths whose class is `config`, not the tier's `harness` default.
const CONFIG_OVERRIDES = [
  'eslint.config.js',
  '.prettierrc.json',
  '.nvmrc',
  '.env.example',
  '.gitattributes',
  '.claude/launch.json',
  'CLAUDE.md',
];

// Paths whose class is `merge` regardless of which tier ships them (two from `copy`, one --
// `.gitignore` -- from `stub`, since npm strips real `.gitignore` files from a git-dependency
// install; see the `stub` comment below).
const MERGE_OVERRIDES = ['.claude/settings.json', '.gitignore', '.prettierignore'];

// Paths seedling used to ship (as `copy`, `stub`, or a `directories` entry) and no longer does,
// mapped to the ownership class they carried while they did -- read only by dist-apply.mjs's
// retirement check (`removed`/`orphaned`), never by the build. A consumer's marker only records
// a path's class going forward (see the retirement comment near the top of dist-apply.mjs), so a
// path that stopped shipping before that map existed would otherwise read back "unknown" and be
// left alone forever, stranding it. A harness path leaving `copy` (or `stub`/`directories`) is
// added here in the same change that removes it; an entry may be dropped once no supported
// consumer's marker can still predate the class it names. `manifest-coverage.test.mjs` asserts a
// `retired` path is never also in `copy`/`stub`/`merge`.
const RETIRED = {
  // consumer-ownership/02: moved from docs/agents/ and docs/ to .seed/agents/docs/ (see ADR
  // 0009 and this file's own header comment on manifest registration) -- every consumer's
  // marker at the time predates `classes`, so these ten paths would otherwise never be
  // retired.
  'docs/agents/domain.md': 'harness',
  'docs/agents/issue-tracker.md': 'harness',
  'docs/agents/tracker-internals.md': 'harness',
  'docs/agents/wayfinding.md': 'harness',
  'docs/agents/memory.md': 'harness',
  'docs/agents/quality-gate-hooks.md': 'harness',
  'docs/agents/triage-labels.md': 'harness',
  'docs/agents/writing.md': 'harness',
  'docs/WORKFLOW.md': 'harness',
  'docs/explainers/README.md': 'harness',
  // batch-workflow/04: /orchestrate folded into /implement (ADR 0016).
  '.claude/skills/orchestrate/SKILL.md': 'harness',
  '.claude/skills/orchestrate/references/planning.md': 'harness',
  // seed-bundle/01: the tracker moved into the Seed bundle at .claude/skills/seed/scripts/.
  '.seed/scripts/seed-index.mjs': 'harness',
  '.seed/scripts/seed-new-issue.mjs': 'harness',
  '.seed/scripts/seed-draft.mjs': 'harness',
  '.seed/scripts/seed-validate-issues.mjs': 'harness',
  '.seed/scripts/seed-check-ticket.mjs': 'harness',
  '.seed/scripts/seed-check-ticket-hook.mjs': 'harness',
  '.seed/scripts/seed-start.mjs': 'harness',
  '.seed/scripts/seed-close.mjs': 'harness',
  '.seed/scripts/seed-session-hook.mjs': 'harness',
  '.seed/scripts/lib/seed-tracker.mjs': 'harness',
  '.seed/scripts/lib/seed-index.mjs': 'harness',
  '.seed/scripts/lib/seed-session.mjs': 'harness',
  '.seed/scripts/lib/seed-close.mjs': 'harness',
  '.seed/scripts/lib/seed-git.mjs': 'harness',
  '.seed/scripts/lib/seed-start.mjs': 'harness',
  '.seed/scripts/lib/seed-ticket.mjs': 'harness',
  '.seed/scripts/seed-check-structure.mjs': 'harness',
  '.seed/scripts/lib/seed-structure.mjs': 'harness',
  '.seed/scripts/lib/seed-structure-config.mjs': 'config',
  '.seed/scripts/seed-memory-state.mjs': 'harness',
  '.seed/scripts/lib/seed-memory-state.mjs': 'harness',
  '.seed/scripts/seed-validate-memory.mjs': 'harness',
  '.seed/scripts/lib/seed-memory-validate.mjs': 'harness',
  '.seed/scripts/lib/seed-memory-digest.mjs': 'harness',
  '.seed/scripts/seed-remember.mjs': 'harness',
  '.seed/ui/generator.mjs': 'harness',
  '.seed/ui/server.mjs': 'harness',
  '.seed/ui/public/app.js': 'harness',
  '.seed/ui/public/logic.js': 'harness',
  '.seed/ui/public/localStorage.js': 'harness',
  '.seed/ui/public/style.css': 'harness',
  '.seed/ui/public/index.html': 'harness',
  '.seed/ui/public/data.json': 'config',
  // seed-bundle/02: hooks and the gate run through `seed.mjs hook <Event>`; gate and setup
  // settings moved into .seed/config.json.
  '.claude/hooks/env-block.mjs': 'harness',
  '.claude/hooks/comment-ratio-gate.mjs': 'harness',
  '.claude/hooks/lib/comment-ratio-config.mjs': 'config',
  '.claude/hooks/ticket-creation-guard.mjs': 'harness',
  '.claude/hooks/format-and-index.mjs': 'harness',
  '.claude/hooks/bash-noise-trim.mjs': 'harness',
  '.claude/hooks/seed-new-issue-context.mjs': 'harness',
  '.claude/hooks/unbounded-find-guard.mjs': 'harness',
  '.claude/hooks/report-gate-failure.mjs': 'harness',
  '.claude/hooks/session-start.mjs': 'harness',
  '.claude/hooks/subagent-start.mjs': 'harness',
  '.claude/hooks/regen-index-after-merge.mjs': 'harness',
  '.claude/hooks/lib/read-stdin.mjs': 'harness',
  '.claude/hooks/lib/paths.mjs': 'harness',
  '.claude/hooks/lib/env-block.mjs': 'harness',
  '.claude/hooks/lib/comment-ratio.mjs': 'harness',
  '.claude/hooks/lib/ticket-creation-guard.mjs': 'harness',
  '.claude/hooks/lib/format-and-index.mjs': 'harness',
  '.claude/hooks/lib/bash-noise-trim.mjs': 'harness',
  '.claude/hooks/lib/seed-new-issue-context.mjs': 'harness',
  '.claude/hooks/lib/unbounded-find-guard.mjs': 'harness',
  '.claude/hooks/lib/report-gate-failure.mjs': 'harness',
  '.claude/hooks/lib/session-start.mjs': 'harness',
  '.claude/hooks/lib/install-dependencies.mjs': 'harness',
  '.claude/hooks/lib/regen-index-after-merge.mjs': 'harness',
  '.claude/hooks/lib/regen-index.mjs': 'harness',
  '.claude/hooks/run-quality-gate.mjs': 'harness',
  '.claude/hooks/lib/quality-gate-runner.mjs': 'harness',
  '.claude/hooks/lib/quality-gate-steps.mjs': 'config',
  '.claude/hooks/lib/quality-gate-executor.mjs': 'harness',
  '.claude/hooks/lib/gate-step-cache.mjs': 'harness',
  '.claude/hooks/lib/foreign-claim.mjs': 'harness',
  '.claude/hooks/lib/quality-gate-decision.mjs': 'harness',
  '.claude/hooks/lib/session-store.mjs': 'harness',
  'scripts/setup-steps.mjs': 'config',
  // seed-bundle/03: the Skills became the /seed router and its references, which `sync`
  // installs; the skills contract check became the bundle contract check.
  'scripts/check-skills-contract.mjs': 'harness',
  'scripts/lib/skills-contract.mjs': 'harness',
  '.claude/skills/LICENSE': 'harness',
  '.claude/skills/ask-matt/PHASE-BOUNDARIES.md': 'harness',
  '.claude/skills/ask-matt/SKILL.md': 'harness',
  '.claude/skills/ask-matt/agents/openai.yaml': 'harness',
  '.claude/skills/clean-code/SKILL.md': 'harness',
  '.claude/skills/clean-english/RULES.md': 'harness',
  '.claude/skills/clean-english/SKILL.md': 'harness',
  '.claude/skills/code-comments/SKILL.md': 'harness',
  '.claude/skills/code-review/SKILL.md': 'harness',
  '.claude/skills/code-review/agents/openai.yaml': 'harness',
  '.claude/skills/code-review/references/architecture-axis.md': 'harness',
  '.claude/skills/code-review/references/correctness-axis.md': 'harness',
  '.claude/skills/codebase-design/DEEPENING.md': 'harness',
  '.claude/skills/codebase-design/DESIGN-IT-TWICE.md': 'harness',
  '.claude/skills/codebase-design/SKILL.md': 'harness',
  '.claude/skills/codebase-design/agents/openai.yaml': 'harness',
  '.claude/skills/create-readme/SKILL.md': 'harness',
  '.claude/skills/diagnosing-bugs/SKILL.md': 'harness',
  '.claude/skills/diagnosing-bugs/agents/openai.yaml': 'harness',
  '.claude/skills/diagnosing-bugs/scripts/hitl-loop.template.sh': 'harness',
  '.claude/skills/document-architecture/SKILL.md': 'harness',
  '.claude/skills/document-architecture/TEMPLATE.md': 'harness',
  '.claude/skills/domain-modeling/ADR-FORMAT.md': 'harness',
  '.claude/skills/domain-modeling/CONTEXT-FORMAT.md': 'harness',
  '.claude/skills/domain-modeling/SKILL.md': 'harness',
  '.claude/skills/domain-modeling/agents/openai.yaml': 'harness',
  '.claude/skills/explain/SKILL.md': 'harness',
  '.claude/skills/explain/TEACHING-PRINCIPLES.md': 'harness',
  '.claude/skills/explore-spec/SKILL.md': 'harness',
  '.claude/skills/explore-spec/agents/openai.yaml': 'harness',
  '.claude/skills/explore-spec/references/spec-template.md': 'harness',
  '.claude/skills/explore-spec/references/ticket-template.md': 'harness',
  '.claude/skills/fix/SKILL.md': 'harness',
  '.claude/skills/grill-me/SKILL.md': 'harness',
  '.claude/skills/grill-me/agents/openai.yaml': 'harness',
  '.claude/skills/grill-with-docs/ADR-FORMAT.md': 'harness',
  '.claude/skills/grill-with-docs/CONTEXT-FORMAT.md': 'harness',
  '.claude/skills/grill-with-docs/SKILL.md': 'harness',
  '.claude/skills/grill-with-docs/agents/openai.yaml': 'harness',
  '.claude/skills/grilling/SKILL.md': 'harness',
  '.claude/skills/grilling/agents/openai.yaml': 'harness',
  '.claude/skills/handoff/SKILL.md': 'harness',
  '.claude/skills/handoff/agents/openai.yaml': 'harness',
  '.claude/skills/implement/SKILL.md': 'harness',
  '.claude/skills/implement/agents/openai.yaml': 'harness',
  '.claude/skills/improve-codebase-architecture/HTML-REPORT.md': 'harness',
  '.claude/skills/improve-codebase-architecture/SKILL.md': 'harness',
  '.claude/skills/improve-codebase-architecture/agents/openai.yaml': 'harness',
  '.claude/skills/mcp-builder/LICENSE.txt': 'harness',
  '.claude/skills/mcp-builder/SKILL.md': 'harness',
  '.claude/skills/mcp-builder/reference/evaluation.md': 'harness',
  '.claude/skills/mcp-builder/reference/mcp_best_practices.md': 'harness',
  '.claude/skills/mcp-builder/reference/node_mcp_server.md': 'harness',
  '.claude/skills/mcp-builder/reference/python_mcp_server.md': 'harness',
  '.claude/skills/mcp-builder/scripts/connections.py': 'harness',
  '.claude/skills/mcp-builder/scripts/evaluation.py': 'harness',
  '.claude/skills/mcp-builder/scripts/example_evaluation.xml': 'harness',
  '.claude/skills/mcp-builder/scripts/requirements.txt': 'harness',
  '.claude/skills/pr-summary/SKILL.md': 'harness',
  '.claude/skills/pr-summary/assets/PR-TEMPLATE.md': 'harness',
  '.claude/skills/prototype/LOGIC.md': 'harness',
  '.claude/skills/prototype/SKILL.md': 'harness',
  '.claude/skills/prototype/UI.md': 'harness',
  '.claude/skills/prototype/agents/openai.yaml': 'harness',
  '.claude/skills/remember/SKILL.md': 'harness',
  '.claude/skills/research/SKILL.md': 'harness',
  '.claude/skills/research/agents/openai.yaml': 'harness',
  '.claude/skills/resolving-merge-conflicts/SKILL.md': 'harness',
  '.claude/skills/resolving-merge-conflicts/agents/openai.yaml': 'harness',
  '.claude/skills/security-audit/SKILL.md': 'harness',
  '.claude/skills/skill-reviewer-and-enhancer/SKILL.md': 'harness',
  '.claude/skills/skill-reviewer-and-enhancer/assets/review-report-template.md': 'harness',
  '.claude/skills/skill-reviewer-and-enhancer/references/anthropic-skill-standards.md': 'harness',
  '.claude/skills/skill-reviewer-and-enhancer/scripts/apply-fixes.mjs': 'harness',
  '.claude/skills/skill-reviewer-and-enhancer/scripts/validate-skill.mjs': 'harness',
  '.claude/skills/spike/SKILL.md': 'harness',
  '.claude/skills/spike/agents/openai.yaml': 'harness',
  '.claude/skills/tdd/SKILL.md': 'harness',
  '.claude/skills/tdd/agents/openai.yaml': 'harness',
  '.claude/skills/tdd/mocking.md': 'harness',
  '.claude/skills/tdd/tests.md': 'harness',
  '.claude/skills/teach/GLOSSARY-FORMAT.md': 'harness',
  '.claude/skills/teach/LEARNING-RECORD-FORMAT.md': 'harness',
  '.claude/skills/teach/MISSION-FORMAT.md': 'harness',
  '.claude/skills/teach/RESOURCES-FORMAT.md': 'harness',
  '.claude/skills/teach/SKILL.md': 'harness',
  '.claude/skills/teach/agents/openai.yaml': 'harness',
  '.claude/skills/to-questionnaire/SKILL.md': 'harness',
  '.claude/skills/to-questionnaire/agents/openai.yaml': 'harness',
  '.claude/skills/to-spec/SKILL.md': 'harness',
  '.claude/skills/to-spec/agents/openai.yaml': 'harness',
  '.claude/skills/to-tickets/SKILL.md': 'harness',
  '.claude/skills/to-tickets/agents/openai.yaml': 'harness',
  '.claude/skills/triage/AGENT-BRIEF.md': 'harness',
  '.claude/skills/triage/OUT-OF-SCOPE.md': 'harness',
  '.claude/skills/triage/SKILL.md': 'harness',
  '.claude/skills/triage/agents/openai.yaml': 'harness',
  '.claude/skills/wayfinder/SKILL.md': 'harness',
  '.claude/skills/wayfinder/agents/openai.yaml': 'harness',
  '.claude/skills/wizard/SKILL.md': 'harness',
  '.claude/skills/wizard/agents/openai.yaml': 'harness',
  '.claude/skills/wizard/template.sh': 'harness',
  '.claude/skills/write-a-skill/SKILL.md': 'harness',
  '.claude/skills/writing-for-agents/SKILL-MECHANICS.md': 'harness',
  '.claude/skills/writing-for-agents/SKILL.md': 'harness',
  '.claude/skills/writing-for-agents/agents/openai.yaml': 'harness',
  // seed-bundle/04: the Harness docs moved into the Seed bundle's docs/; WORKFLOW.md split into
  // the README, the router, the tracker doc, and /seed fix.
  '.seed/agents/docs/WORKFLOW.md': 'harness',
  '.seed/agents/docs/domain.md': 'harness',
  '.seed/agents/docs/issue-tracker.md': 'harness',
  '.seed/agents/docs/tracker-internals.md': 'harness',
  '.seed/agents/docs/wayfinding.md': 'harness',
  '.seed/agents/docs/memory.md': 'harness',
  '.seed/agents/docs/quality-gate-hooks.md': 'harness',
  '.seed/agents/docs/triage-labels.md': 'harness',
  '.seed/agents/docs/writing.md': 'harness',
  '.seed/agents/docs/README.md': 'harness',
};

export const MANIFEST = {
  copy: [
    '.claude/settings.json',
    '.claude/launch.json',
    'scripts/lib/dist-build.mjs',
    'scripts/lib/dist-manifest.mjs',
    'scripts/setup.mjs',
    'scripts/lib/setup.mjs',
    'scripts/reap.mjs',
    'scripts/lib/reap.mjs',
    'scripts/sync-default-branch.mjs',
    'scripts/lib/sync-default-branch.mjs',
    // Ships only for isWorkingTreeClean, which sync-default-branch.mjs imports -- see the
    // exclude-tier comment on scripts/release.mjs for why the release-tagging CLI/test stay
    // maintainer-only while this lib module now ships.
    'scripts/lib/release.mjs',
    'CLAUDE.md',
    '.claude/rules/seedling.md',
    // Ships the explainer shelf's convention doc (see the `docs/explainers/.gitkeep` stub
    // below for how the shelf itself gets created in a consumer's tree) -- the shipped
    // `/explain` skill offers the shelf only where it exists, and points at this doc for the
    // convention.
    'eslint.config.js',
    '.prettierrc.json',
    '.prettierignore',
    '.env.example',
    '.nvmrc',
    '.gitattributes',
  ],

  // Directories shipped as a whole tree. Empty: the Skills that shipped here are now the Seed
  // bundle, which `sync` installs.
  directories: [],

  // Files under the tool/script/doc directories that scripts/lib/manifest-coverage.test.mjs
  // checks and that deliberately don't ship: each one either drives the build/apply
  // machinery itself (part of the installed npm package via the git-dependency mechanism,
  // never copied into a consumer's own tree — see ADR 0003) or tests something that only
  // makes sense against seedling's own repo tree.
  exclude: [
    // No `*.test.mjs` ships from the copy tier -- each would be a merge surface with no
    // consumer-side value once the file it tests is seedling-owned. The consumer still runs
    // seedling's harness suite (see MANIFEST.consumerScripts' `test:scripts` rename below), but
    // from the installed package's own tree in node_modules/seedling, which already holds every
    // one of these files as part of the git-dependency's full source checkout -- see ADR 0003.
    // scripts/run-consumer-tests.mjs (also excluded, below the dist-machinery block) is what
    // resolves and runs that suite from wherever it's invoked.
    'scripts/lib/setup.test.mjs',
    'scripts/lib/reap.integration.test.mjs',
    'scripts/lib/sync-default-branch.integration.test.mjs',
    // The reporter test:scripts passes as `--test-reporter=<path>` is only ever resolved from
    // node_modules/seedling, where its caller (scripts/run-consumer-tests.mjs) lives, so a
    // copy in the consumer's tree would be one more merge surface with nothing reading it.
    'scripts/lib/quiet-test-reporter.mjs',
    'scripts/lib/quiet-test-reporter.test.mjs',
    // The consumer-suite runner and the module that computes its file list (ticket 09). Both
    // are invoked directly from node_modules/seedling by the shipped `test:scripts` command
    // (below), never copied into the consumer's own tree.
    'scripts/run-consumer-tests.mjs',
    'scripts/lib/consumer-test-suite.mjs',
    'scripts/lib/consumer-test-suite.test.mjs',
    // Seedling's own test runner: it splits test:scripts into the fast and integration tiers.
    'scripts/run-tests.mjs',
    'scripts/lib/test-tiers.mjs',
    'scripts/lib/test-tiers.test.mjs',
    'scripts/lib/gate-tiers-parity.test.mjs',
    'scripts/archive/sync-skills/sync-skills.mjs',
    'scripts/archive/sync-skills/lib/skills-sync.mjs',
    'scripts/archive/sync-skills/lib/skills-sync.test.mjs',
    'scripts/build.mjs',
    'scripts/release-template-branch.mjs',
    // Tags seedling's own releases (see "Releasing" in README.md) -- maintainer-only, a
    // consumer never runs this against their own repo. scripts/lib/release.mjs ships instead
    // (moved to the `copy` tier below): sync-default-branch.mjs imports isWorkingTreeClean from
    // it, and that script does reach a consumer's tree.
    'scripts/release.mjs',
    'scripts/lib/release.test.mjs',
    // The release's own steps: the checks around the tag, and the installed-package check that
    // `npm run release` and `npm run test:scripts:installed` run. Both only make sense in
    // seedling's checkout.
    'scripts/lib/release-flow.mjs',
    'scripts/lib/release-flow.integration.test.mjs',
    'scripts/lib/installed-package-check.mjs',
    'scripts/lib/installed-package-check.test.mjs',
    'scripts/test-installed.mjs',
    // Bumps the maintainer's own consumer checkouts to a seedling release; it runs only from
    // seedling's checkout, against the gitignored consumers.json there.
    'scripts/bump-consumers.mjs',
    'scripts/lib/bump-consumers.mjs',
    'scripts/lib/bump-consumers.test.mjs',
    'scripts/lib/bump-consumers.integration.test.mjs',
    // Merges the improvement candidates of the same consumers.json checkouts for seedling's own
    // `/seed improve`; maintainer-only like the bump.
    'scripts/collect-candidates.mjs',
    'scripts/lib/collect-candidates.mjs',
    'scripts/lib/collect-candidates.integration.test.mjs',
    // Reads seedling's own copy of the `/seed improve` reference.
    'scripts/lib/improve-presence.test.mjs',
    'scripts/lib/dist-build.test.mjs',
    'scripts/lib/dist-apply.mjs',
    'scripts/lib/dist-apply.test.mjs',
    'scripts/lib/backfill-base.mjs',
    'scripts/lib/backfill-base.test.mjs',
    'scripts/lib/migrate-claude-md.mjs',
    'scripts/lib/migrate-claude-md.test.mjs',
    // Apply machinery, not a consumer-facing tool — bin/seedling.mjs pulls it in through
    // node_modules/seedling instead, the same as dist-apply.mjs above.
    'scripts/lib/unified-diff.mjs',
    'scripts/lib/unified-diff.test.mjs',
    'scripts/lib/force-resolver.mjs',
    'scripts/lib/force-resolver.test.mjs',
    'scripts/lib/interactive-resolver.mjs',
    'scripts/lib/interactive-resolver.test.mjs',
    'scripts/lib/ticket-path-parity.test.mjs',
    'scripts/lib/node-version-parity.test.mjs',
    // Asserts that .claude/rules/seedling.md's "Quality gate" section names every
    // GATE_STEPS step. A consumer's own quality-gate-steps.mjs is expected to diverge from
    // seedling's (see the comment below on why that file itself never ships), so this would
    // fail a test they never wrote — same reason the *-parity.test.mjs family stays home.
    'scripts/lib/quality-gate-docs-parity.test.mjs',
    'scripts/lib/session-store-parity.test.mjs',
    'scripts/lib/foreign-claim-parity.test.mjs',
    // Asserts every copy-tier code file's header against this manifest's own classes -- fails
    // against a consumer's harness files the moment they diverge from seedling's own tree.
    'scripts/lib/ownership-header-parity.test.mjs',
    'scripts/lib/manifest-coverage.test.mjs',
    // Asserts that this file's own header comment states its registration rule for every
    // monitored directory -- a maintainer-authoring check, not a consumer one: dist-manifest.mjs
    // ships `harness`-class and is never hand-edited once applied, so nothing in a consumer's
    // tree could ever fail this differently than seedling's own copy already does.
    'scripts/lib/manifest-doc-parity.test.mjs',
    // Asserts that seedling's own Skill text still carries the stop-point memory nudge. A consumer
    // is free to edit or delete that nudge from their copy of /fix, so shipping this would fail a
    // test they never wrote -- the same reason the *-parity.test.mjs family above stays home.
    'scripts/lib/memory-nudge-presence.test.mjs',
    // Asserts seedling's own issue-tracker.md still carries the Batch rules, for the same
    // maintainer-side reason as the presence test above.
    'scripts/lib/tracker-batch-rules-presence.test.mjs',
    'scripts/lib/batch-review-presence.test.mjs',
    'scripts/lib/lesson-sweep-presence.test.mjs',
    'scripts/lib/implement-batch-presence.test.mjs',
    'scripts/lib/spike-presence.test.mjs',
    'scripts/lib/subagent-fallback-presence.test.mjs',
    'scripts/lib/retired-skill-names-presence.test.mjs',
    'scripts/lib/rules-drift-parity.test.mjs',
    'scripts/lib/frozen-hook-block-parity.integration.test.mjs',
    // Compares the manifest literal above against `formatStateFile`; both sides are
    // maintainer-side, and dist-manifest.mjs itself never ships.
    'scripts/lib/memory-state-stub-parity.test.mjs',
    // Compares remember.md's stated cap against MAX_CONTENT_LENGTH in seedling's own tree.
    'scripts/lib/memory-cap-parity.test.mjs',
    'scripts/lib/remember-rules-presence.test.mjs',
    'scripts/lib/readme-scripts-parity.test.mjs',
    // README.md never ships either (see the entry above), so this parity check has nothing to
    // check in a consumer's tree.
    'scripts/lib/readme-heading-parity.test.mjs',
    // Explainers are per-repo prose: this one snapshots seedling's own agent-memory branch.
    'docs/explainers/agent-memory.md',
    // Same reasoning: snapshots seedling's own apply-ownership branch and ticket history.
    'docs/explainers/apply-ownership.md',
    // The memory log is per-project by definition: these are seedling's own lessons, written
    // against seedling's own features, and a consumer's digest would surface them under slugs
    // that mean nothing in their repo. A consumer starts with no log at all -- seed-remember.mjs
    // creates it on the first write -- which readMemoryState and the digest both already treat
    // as "nothing recorded yet".
    '.seed/memory/log.jsonl',
  ],

  // Content embedded directly in the manifest rather than read from a source file at
  // build time. `CONTEXT.md`/`docs/adr/.gitkeep`/`docs/explainers/.gitkeep`/
  // `.seed/issues/.gitkeep`/`data.json` are genuinely blank templates. `.gitignore` is
  // different: it ships real, non-empty
  // content, but can't go through the `copy` tier above — npm's git-dependency install
  // strips `.gitignore`/`.npmignore` from the installed package tree (a long-standing
  // npm-packlist behavior that treats them as packaging meta-files, not payload), so
  // `buildDist` running inside an installed `node_modules/seedling` would find no source
  // file to copy. Keeping the content here instead of at a real `.gitignore` path sidesteps
  // that. Also intentionally omits the `/dist/` rule from this repo's own `.gitignore` —
  // that's an artifact of seedling's own build, not something a consumer's repo needs.
  stub: {
    'CONTEXT.md': `# Project

## Language

_No terms defined yet — see \`.claude/skills/seed/docs/domain.md\` and the \`domain-modeling\` method._
`,
    'docs/adr/.gitkeep': '',
    // Creates the explainer shelf in a consumer's tree from the first apply -- see
    // `.claude/skills/seed/docs/explainers.md` for the shelf's convention.
    'docs/explainers/.gitkeep': '',
    '.seed/issues/.gitkeep': '',
    // The feature ships off. Copying this verbatim would hand a consumer whatever state
    // seedling's own tree is in -- `active`, while this repo dogfoods it -- making the opt-in
    // on their behalf. Byte-identical to `formatStateFile('inactive')`, which
    // memory-state-stub-parity.test.mjs enforces: any difference and `dist-apply` reads an
    // untouched consumer marker as the consumer's own edit of this config-class file, so a
    // later change to the shipped default reports `kept` instead of `default-changed`.
    '.seed/memory/state.json': '{\n  "state": "inactive"\n}\n',
    '.gitignore': `
# Merge conflicts apply couldn't resolve automatically -- see CONTEXT.md's Conflict entry
/.seedling/conflicts/

# Generated by .seed/ui/generator.mjs (see npm run seed:ui)
/.seed/ui/public/data.json

# Generated by .seed/scripts/seed-index.mjs from the ticket files — never hand-edit
/.seed/issues/INDEX.md

# Session-to-ticket bindings written by npm run seed:start — machine-local, never shared
/.seed/.sessions.json

# Last-known-passing signature for skipIfUnchanged GATE_STEPS — machine-local, never shared
/.seed/.gate-cache.json

# Node modules and dependency files
node_modules/
/yarn.lock

# Environment files
/.env
.env*.local

# TypeScript cache
*.tsbuildinfo

# Logs
npm-debug.log*
yarn-debug.log*
yarn-error.log*

# macOS
.DS_Store
`,
  },

  merge: 'package.json',
  mergeKeys: ['scripts', 'devDependencies', 'engines'],

  // Within the `scripts` merge key, only these entries ship — not seedling's whole
  // `scripts` object. `build`, `prepare`, and `release:template-branch` invoke files
  // (`scripts/build.mjs`, `scripts/release-template-branch.mjs`, `scripts/lib/dist-*.mjs`)
  // that are maintainer-only and never appear in the `copy` tier above. Merging them into a
  // consumer's package.json would give them an unrunnable `prepare` script that crashes
  // their next `npm install`.
  //
  // Every entry is a plain script name copied verbatim (source key === consumer key), except
  // `test:scripts`: `{ from, as }` renames `test:scripts:own` to it -- the same globs as
  // seedling's own `test:scripts`, but pointed at node_modules/seedling's copy of the reporter
  // since `scripts/lib`'s own never ships. `test:scripts:consumer` ships unrenamed alongside it,
  // for verifying the installed copy itself (docs/agents/quality-gate-hooks.md).
  consumerScripts: [
    'setup',
    'reap',
    'sync-default-branch',
    { from: 'test:scripts:own', as: 'test:scripts' },
    'test:scripts:consumer',
    'format',
    'format:check',
    'lint',
  ],
};

// Computed after the object literal above so it can derive from `copy`/`stub` instead of
// hand-listing the ~130 harness paths a second time -- see the module header comment for
// why the overrides exist and dist-build.mjs's `ownershipClass` for how this is read.
MANIFEST.retired = RETIRED;

MANIFEST.classes = {
  harness: MANIFEST.copy.filter(
    (filePath) => !CONFIG_OVERRIDES.includes(filePath) && !MERGE_OVERRIDES.includes(filePath),
  ),
  config: [
    ...Object.keys(MANIFEST.stub).filter((filePath) => !MERGE_OVERRIDES.includes(filePath)),
    ...CONFIG_OVERRIDES,
  ],
  merge: [...MERGE_OVERRIDES],
  package: [MANIFEST.merge],
};

// The fixed first-line comment (see CONTEXT.md's Ownership header entry) every `copy`-tier
// `.mjs`/`.js` file opens with, one string per `ownershipClass`, so the parity test, a file's
// author, and any future stamp all read the same source instead of each inventing wording.
// `harness`'s string is a prefix, not a complete line: it stops right before the "project
// changes go to" clause the file's own author fills in, naming the config-class seam
// (`.seed/config.json`) or the mirrored
// Project doc a change to this file's behavior belongs in instead -- a file's own author joins
// the two pieces by hand, and scripts/lib/ownership-header-parity.test.mjs checks the result.
export const OWNERSHIP_HEADERS = {
  config: '// Yours. Seedling created this file once and never rewrites it -- edit freely.',
  harness:
    "// Seedling's, overwritten on every apply -- local edits are lost. Project changes go to ",
  merge: '// Shared. Both sides edit this file; apply applies a three-way merge.',
};
