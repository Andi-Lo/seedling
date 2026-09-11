// Seedling's, overwritten on every apply -- local edits are lost. Project changes go to CLAUDE.md.
/**
 * The manifest describing what `buildDist` ships into `dist/`.
 * See docs/adr/0001-distribution-via-git-url-dependency.md and .seed/issues/dist-distribution/spec.md,
 * and .seed/issues/apply-ownership/spec.md for the ownership classes below.
 *
 * Manifest registration: adding a file under `.claude/hooks/`, `.claude/rules/`,
 * `.seed/agents/docs/`, `scripts/`, `.seed/scripts/`, `.seed/ui/`, or `.seed/memory/`? Register
 * it here as part of the same change -- `copy` ships it to consumer projects, `exclude` records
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
 * `directories` ships a whole tree as one line instead of hand-listing every file in it --
 * scoped to `skills/` only (see docs/adr/0004-seedling-owns-skill-content.md), because the
 * likeliest failure there is "a Skill ships whose SKILL.md links to a file that didn't come
 * with it": present, invoked, quietly broken. Every other tier stays an explicit list.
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
// The directories where a hand-listed flat tier is the shipping mechanism -- as opposed to
// `skills/`, which ships wholesale through the `directories` tier and so has no omission
// footgun to close here. Two checks read this list: manifest-coverage.test.mjs, which fails
// when a tracked file here reaches neither `copy` nor `exclude`, and manifest-doc-parity.test.mjs,
// which fails when one of these directories goes unnamed in CLAUDE.md's statement of the rule.
export const MONITORED_DIRECTORIES = [
  '.claude/hooks',
  '.claude/rules',
  '.seed/agents/docs',
  'scripts',
  '.seed/scripts',
  '.seed/ui',
  '.seed/memory',
];

// Copy-tier paths whose class is `config`, not the tier's `harness` default.
const CONFIG_OVERRIDES = [
  'eslint.config.js',
  '.prettierrc.json',
  '.nvmrc',
  '.env.example',
  '.gitattributes',
  '.claude/launch.json',
  '.claude/hooks/lib/quality-gate-steps.mjs',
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
};

export const MANIFEST = {
  copy: [
    '.claude/settings.json',
    '.claude/launch.json',
    '.claude/hooks/env-block.mjs',
    '.claude/hooks/ticket-creation-guard.mjs',
    '.claude/hooks/format-and-index.mjs',
    '.claude/hooks/bash-noise-trim.mjs',
    '.claude/hooks/seed-new-issue-context.mjs',
    '.claude/hooks/unbounded-find-guard.mjs',
    '.claude/hooks/report-gate-failure.mjs',
    '.claude/hooks/session-start.mjs',
    '.claude/hooks/subagent-start.mjs',
    '.claude/hooks/regen-index-after-merge.mjs',
    '.claude/hooks/lib/read-stdin.mjs',
    '.claude/hooks/lib/paths.mjs',
    '.claude/hooks/lib/env-block.mjs',
    '.claude/hooks/lib/ticket-creation-guard.mjs',
    '.claude/hooks/lib/format-and-index.mjs',
    '.claude/hooks/lib/bash-noise-trim.mjs',
    '.claude/hooks/lib/seed-new-issue-context.mjs',
    '.claude/hooks/lib/unbounded-find-guard.mjs',
    '.claude/hooks/lib/report-gate-failure.mjs',
    '.claude/hooks/lib/session-start.mjs',
    '.claude/hooks/lib/install-dependencies.mjs',
    '.claude/hooks/lib/regen-index-after-merge.mjs',
    '.claude/hooks/lib/regen-index.mjs',
    '.claude/hooks/run-quality-gate.mjs',
    '.claude/hooks/lib/quality-gate-runner.mjs',
    '.claude/hooks/lib/quality-gate-steps.mjs',
    '.claude/hooks/lib/quality-gate-executor.mjs',
    '.claude/hooks/lib/foreign-claim.mjs',
    '.claude/hooks/lib/quality-gate-decision.mjs',
    '.claude/hooks/lib/session-store.mjs',
    'scripts/check-skills-contract.mjs',
    'scripts/lib/skills-contract.mjs',
    // skills-contract.mjs imports listFilesRecursive from dist-build.mjs, which in turn
    // imports MANIFEST from dist-manifest.mjs at module scope -- both have to ship or the
    // import chain dies at ERR_MODULE_NOT_FOUND on a consumer's first `node scripts/check-skills-contract.mjs`.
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
    '.seed/agents/docs/WORKFLOW.md',
    '.seed/agents/docs/domain.md',
    '.seed/agents/docs/issue-tracker.md',
    '.seed/agents/docs/tracker-internals.md',
    '.seed/agents/docs/wayfinding.md',
    '.seed/agents/docs/memory.md',
    '.seed/agents/docs/quality-gate-hooks.md',
    '.seed/agents/docs/triage-labels.md',
    '.seed/agents/docs/writing.md',
    // Ships the explainer shelf's convention doc (see the `docs/explainers/.gitkeep` stub
    // below for how the shelf itself gets created in a consumer's tree) -- the shipped
    // `/explain` skill offers the shelf only where it exists, and points at this doc for the
    // convention.
    '.seed/agents/docs/README.md',
    '.seed/scripts/seed-index.mjs',
    '.seed/scripts/seed-new-issue.mjs',
    '.seed/scripts/seed-draft.mjs',
    '.seed/scripts/seed-validate-issues.mjs',
    '.seed/scripts/seed-check-ticket.mjs',
    '.seed/scripts/seed-check-ticket-hook.mjs',
    '.seed/scripts/seed-start.mjs',
    '.seed/scripts/seed-close.mjs',
    '.seed/scripts/seed-session-hook.mjs',
    '.seed/scripts/lib/seed-tracker.mjs',
    '.seed/scripts/lib/seed-index.mjs',
    '.seed/scripts/lib/seed-session.mjs',
    '.seed/scripts/lib/seed-close.mjs',
    '.seed/scripts/lib/seed-git.mjs',
    '.seed/scripts/lib/seed-start.mjs',
    '.seed/scripts/lib/seed-ticket.mjs',
    '.seed/scripts/seed-memory-state.mjs',
    '.seed/scripts/lib/seed-memory-state.mjs',
    '.seed/scripts/seed-validate-memory.mjs',
    '.seed/scripts/lib/seed-memory-validate.mjs',
    '.seed/scripts/lib/seed-memory-digest.mjs',
    '.seed/scripts/seed-remember.mjs',
    '.seed/ui/generator.mjs',
    '.seed/ui/server.mjs',
    '.seed/ui/public/app.js',
    '.seed/ui/public/logic.js',
    '.seed/ui/public/localStorage.js',
    '.seed/ui/public/style.css',
    '.seed/ui/public/index.html',
    'eslint.config.js',
    '.prettierrc.json',
    '.prettierignore',
    '.env.example',
    '.nvmrc',
    '.gitattributes',
  ],

  // Directories shipped as a whole tree, one line each, rather than hand-listed file by
  // file. Scoped to `skills/` only — see the module header above. `from` is this repo's own
  // source location; `to` is where it lands in a consumer's tree — a consumer's Skills must
  // land at `.claude/skills/` for Claude Code to discover them (see CONTEXT.md's Skill
  // definition), which this repo's own `skills/` source location is not.
  directories: [{ from: 'skills', to: '.claude/skills', class: 'harness' }],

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
    '.claude/hooks/lib/paths.test.mjs',
    '.claude/hooks/lib/env-block.test.mjs',
    '.claude/hooks/lib/ticket-creation-guard.test.mjs',
    '.claude/hooks/lib/format-and-index.test.mjs',
    '.claude/hooks/lib/bash-noise-trim.test.mjs',
    '.claude/hooks/lib/seed-new-issue-context.test.mjs',
    '.claude/hooks/lib/unbounded-find-guard.test.mjs',
    '.claude/hooks/lib/report-gate-failure.test.mjs',
    '.claude/hooks/lib/session-start.test.mjs',
    '.claude/hooks/lib/install-dependencies.test.mjs',
    '.claude/hooks/lib/regen-index-after-merge.test.mjs',
    '.claude/hooks/lib/quality-gate-runner.test.mjs',
    '.claude/hooks/lib/quality-gate-executor.test.mjs',
    '.claude/hooks/lib/foreign-claim.test.mjs',
    '.claude/hooks/lib/quality-gate-decision.test.mjs',
    'scripts/lib/skills-contract.test.mjs',
    'scripts/lib/setup.test.mjs',
    'scripts/lib/reap.test.mjs',
    'scripts/lib/sync-default-branch.test.mjs',
    '.seed/scripts/lib/seed-tracker.test.mjs',
    '.seed/scripts/lib/seed-index.test.mjs',
    '.seed/scripts/lib/seed-new-issue.test.mjs',
    '.seed/scripts/lib/seed-draft.test.mjs',
    '.seed/scripts/lib/seed-check-ticket.test.mjs',
    '.seed/scripts/lib/seed-check-ticket-hook.test.mjs',
    '.seed/scripts/lib/seed-session.test.mjs',
    '.seed/scripts/lib/seed-git.test.mjs',
    '.seed/scripts/lib/seed-ritual.test.mjs',
    '.seed/scripts/lib/seed-memory-state.test.mjs',
    '.seed/scripts/lib/seed-memory-validate.test.mjs',
    '.seed/scripts/lib/seed-memory-digest.test.mjs',
    '.seed/ui/logic.test.mjs',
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
    // Mirrors skills/ into this repo's own .claude/skills/ so a session working on seedling
    // itself can discover its Skills — a problem only seedling's own checkout has, since a
    // consumer gets .claude/skills/ from the `directories` tier above at apply time instead.
    // See docs/adr/0004-seedling-owns-skill-content.md.
    'scripts/generate-claude-skills.mjs',
    'scripts/lib/skills-mirror.mjs',
    'scripts/lib/skills-mirror.test.mjs',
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
    // Asserts that .claude/rules/seedling.md's "Code quality gates" section names every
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
    // Compares the manifest literal above against `formatStateFile`; both sides are
    // maintainer-side, and dist-manifest.mjs itself never ships.
    'scripts/lib/memory-state-stub-parity.test.mjs',
    'scripts/lib/readme-scripts.test.mjs',
    // README.md never ships either (see the entry above), so this parity check has nothing to
    // check in a consumer's tree.
    'scripts/lib/readme-heading-parity.test.mjs',
    // A one-off investigation note tied to this repo's own tickets 22/23, not template
    // documentation a consumer project would want.
    // Asserts a fixed shape (e.g. "lint runs first") against quality-gate-steps.mjs, which ships
    // as the consumer's own reconfiguration surface (see that file's header comment) and gets
    // edited per-project. A consumer who customizes it — reorders steps, drops one, adds a
    // typecheck step — fails a test they never wrote and cannot pass without reverting their own
    // config; apply's broken-import guard (ticket 25) then treats every future apply as broken,
    // since this test imports the file apply correctly leaves alone as locally edited. Only this
    // shipped test asserts against consumer-owned config; quality-gate-steps.mjs itself still
    // ships as the starting default.
    '.claude/hooks/lib/quality-gate-steps.test.mjs',
    // Explainers are per-repo prose — this one snapshots seedling's own agent-memory branch
    // and references seedling's own tickets. Only the shelf's README above ships; a
    // consumer's explainers are their own.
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

_No terms defined yet — see \`.seed/agents/docs/domain.md\` and the \`/domain-modeling\` skill._
`,
    'docs/adr/.gitkeep': '',
    // Creates the explainer shelf in a consumer's tree from the first apply -- see
    // `.seed/agents/docs/README.md`, shipped above, for the shelf's convention.
    'docs/explainers/.gitkeep': '',
    '.seed/issues/.gitkeep': '',
    '.seed/ui/public/data.json': '[]\n',
    // The feature ships off. Copying this verbatim would hand a consumer whatever state
    // seedling's own tree is in -- `active`, while this repo dogfoods it -- making the opt-in
    // on their behalf. Byte-identical to `formatStateFile('inactive')`, which
    // memory-state-stub-parity.test.mjs enforces: any difference and `dist-apply` reads an
    // untouched consumer marker as the consumer's own edit of this config-class file, so a
    // later change to the shipped default reports `kept` instead of `default-changed`.
    '.seed/memory/state.json': '{\n  "state": "inactive"\n}\n',
    // The config-class seam for project setup steps (see docs/adr/0009's Consequences and
    // .seed/issues/consumer-ownership/spec.md's "SETUP_STEPS is the GATE_STEPS pattern"),
    // shipped empty here the same as this repo's own copy at scripts/setup-steps.mjs -- unlike
    // state.json above there is no default this repo dogfoods differently, so the two stay
    // byte-identical by hand rather than needing their own parity test.
    'scripts/setup-steps.mjs': `// Yours. Seedling created this file once and never rewrites it -- edit freely.
//
// \`npm run setup\` runs seedling's own install steps first, unchanged, then
// every step listed here, in order — the same shape as \`.claude/hooks/lib/quality-gate-steps.mjs\`
// for the quality gate. Add a project-specific setup step (a browser install, a database seed)
// here instead of editing \`scripts/setup.mjs\` or \`scripts/lib/setup.mjs\`: those are seedling's
// and get overwritten on every \`npx seedling apply\`, but this file survives every apply untouched.
//
// A step is \`{ label, command, args, cwd }\` — \`label\` is the line printed before it runs,
// \`command\`/\`args\` are passed straight to Node's \`spawnSync\`, and \`cwd\` is the directory it runs
// in (usually your repo root). A failing step (non-zero exit) stops the run right there.
//
// Example:
// export const SETUP_STEPS = [
//   { label: 'Installing browsers', command: 'npx', args: ['playwright', 'install'], cwd: '.' },
// ];
export const SETUP_STEPS = [];
`,
    '.gitignore': `
# Merge conflicts apply couldn't resolve automatically -- see CONTEXT.md's Conflict entry
/.seedling/conflicts/

# Generated by .seed/ui/generator.mjs (see npm run seed:ui)
/.seed/ui/public/data.json

# Generated by .seed/scripts/seed-index.mjs from the ticket files — never hand-edit
/.seed/issues/INDEX.md

# Session-to-ticket bindings written by npm run seed:start — machine-local, never shared
/.seed/.sessions.json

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
  // `test:scripts`: seedling's own `test:scripts` (unchanged, full suite) runs against files in
  // *this* repo's own tree, which is exactly what a consumer's applied tree does not have once
  // ticket 09 stops shipping `*.test.mjs` files. `{ from, as }` renames the source script
  // `test:scripts:consumer` -- a template command hard-coded to run against
  // node_modules/seedling, not against `../../scripts` relative to itself, so it only makes
  // sense once installed as a dependency -- to the consumer-facing `test:scripts` key.
  consumerScripts: [
    'setup',
    'reap',
    'sync-default-branch',
    { from: 'test:scripts:consumer', as: 'test:scripts' },
    'format',
    'format:check',
    'lint',
    'seed:new-issue',
    'seed:draft',
    'seed:validate',
    'seed:index',
    'seed:ui',
    'seed:start',
    'seed:close',
    'seed:memory-state',
    'seed:validate-memory',
    'seed:remember',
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
// (`.claude/hooks/lib/quality-gate-steps.mjs`, `scripts/setup-steps.mjs`) or the mirrored
// Project doc a change to this file's behavior belongs in instead -- see `ownershipHeader`
// below for how the two pieces join, and scripts/lib/ownership-header-parity.test.mjs for how
// a filled-in clause is checked.
export const OWNERSHIP_HEADERS = {
  config: '// Yours. Seedling created this file once and never rewrites it -- edit freely.',
  harness:
    "// Seedling's, overwritten on every apply -- local edits are lost. Project changes go to ",
  merge: '// Shared. Both sides edit this file; apply applies a three-way merge.',
};

// Builds the literal first-line comment for a given class -- `config` and `merge` are complete
// as-is, `harness` needs the caller's own "project changes go to" clause (a path or seam name,
// no trailing period) appended and closed. Throws on a `harness` call with no clause so a stamp
// can never ship the bare prefix as if it were the whole sentence.
export function ownershipHeader(cls, clause) {
  if (cls === 'harness') {
    if (!clause) {
      throw new Error('ownershipHeader("harness", clause) needs a non-empty clause');
    }
    return `${OWNERSHIP_HEADERS.harness}${clause}.`;
  }
  return OWNERSHIP_HEADERS[cls];
}
