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
    '.gitignore',
  ],

  stub: {
    'CONTEXT.md': `# Project

## Language

_No terms defined yet — see \`docs/agents/domain.md\` and the \`/domain-modeling\` skill._
`,
    'docs/adr/.gitkeep': '',
    '.seed/issues/.gitkeep': '',
    '.seed/ui/public/data.json': '[]\n',
  },

  merge: 'package.json',
  mergeKeys: ['scripts', 'devDependencies'],
};
