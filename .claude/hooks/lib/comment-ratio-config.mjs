// Yours. Seedling created this file once and never rewrites it -- edit freely.
//
// Tune the comment-ratio gate here; .seed/agents/docs/quality-gate-hooks.md explains the rule
// and the SEED_SKIP_COMMENT_GATE=1 session bypass. exemptFiles lists the .mjs/.js config-class
// files every consumer receives -- a seedling-only path here would be a no-op there.
export const COMMENT_RATIO_CONFIG = {
  minRunLines: 6,
  ratio: 3,
  exemptFiles: [
    '.claude/hooks/lib/quality-gate-steps.mjs',
    'scripts/setup-steps.mjs',
    '.claude/hooks/lib/comment-ratio-config.mjs',
    '.claude/skills/seed/scripts/gate/structure-config.mjs',
    'eslint.config.js',
  ],
};
