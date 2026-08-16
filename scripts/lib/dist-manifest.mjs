/**
 * The four-tier manifest describing what `buildDist` ships into `dist/`.
 * See docs/adr/0001-distribution-via-git-url-dependency.md and .seed/issues/dist-distribution/spec.md.
 *
 * Maintained by hand: a new generic tooling file must be added to `copy` (or `stub`) here,
 * or it silently won't ship.
 */
export const MANIFEST = {
  copy: [
    '.claude/settings.json',
    '.claude/launch.json',
    'CLAUDE.md',
    'docs/agents/domain.md',
    'docs/agents/issue-tracker.md',
    'docs/agents/quality-gate-hooks.md',
    'docs/agents/triage-labels.md',
    'scripts/sync-skills.mjs',
    'scripts/lib/skills-sync.mjs',
    'scripts/lib/skills-sync.test.mjs',
    '.seed/scripts/seed-index.mjs',
    '.seed/scripts/seed-new-issue.mjs',
    '.seed/scripts/seed-validate-issues.mjs',
    '.seed/scripts/lib/seed-tracker.mjs',
    '.seed/scripts/lib/seed-tracker.test.mjs',
    '.seed/scripts/lib/seed-new-issue.test.mjs',
    '.seed/ui/generator.mjs',
    '.seed/ui/server.mjs',
    '.seed/ui/logic.test.mjs',
    '.seed/ui/public/app.js',
    '.seed/ui/public/logic.js',
    '.seed/ui/public/style.css',
    '.seed/ui/public/index.html',
    'eslint.config.js',
    '.prettierrc.json',
    '.prettierignore',
    '.env.example',
    '.nvmrc',
    '.gitattributes',
  ],

  // Content embedded directly in the manifest rather than read from a source file at
  // build time. `CONTEXT.md`/`docs/adr/.gitkeep`/`.seed/issues/.gitkeep`/`data.json` are
  // genuinely blank templates. `.gitignore` is different: it ships real, non-empty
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

_No terms defined yet — see \`docs/agents/domain.md\` and the \`/domain-modeling\` skill._
`,
    'docs/adr/.gitkeep': '',
    '.seed/issues/.gitkeep': '',
    '.seed/ui/public/data.json': '[]\n',
    '.gitignore': `# Node modules and dependency files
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
  mergeKeys: ['scripts', 'devDependencies'],

  // Within the `scripts` merge key, only these entries ship — not seedling's whole
  // `scripts` object. `build`, `prepare`, and `release:template-branch` invoke files
  // (`scripts/build.mjs`, `scripts/release-template-branch.mjs`, `scripts/lib/dist-*.mjs`)
  // that are maintainer-only and never appear in the `copy` tier above. Merging them into a
  // consumer's package.json would give them an unrunnable `prepare` script that crashes
  // their next `npm install`.
  consumerScripts: [
    'sync-skills',
    'test:scripts',
    'format',
    'format:check',
    'lint',
    'seed:new-issue',
    'seed:validate',
    'seed:index',
    'seed:ui',
  ],
};
