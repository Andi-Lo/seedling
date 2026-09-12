// Yours. Seedling created this file once and never rewrites it -- edit freely.
//
// Tune the comment-ratio gate here: a comment run of at least minRunLines lines that is ratio
// times longer than the code it precedes gets blocked. See comment-ratio-gate.mjs and
// .seed/agents/docs/quality-gate-hooks.md. To bypass the gate for one edit (e.g. an
// intentionally long hand-authored comment), set SEED_SKIP_COMMENT_GATE=1 in the shell that
// launches Claude Code, or in .claude/settings.local.json's gitignored `env` block.
//
// exemptFiles only lists CONFIG_OVERRIDES paths that are actually .mjs/.js config-class files
// shipped to every consumer -- a seedling-only path here would be a no-op there.
export const COMMENT_RATIO_CONFIG = {
  minRunLines: 6,
  ratio: 3,
  exemptFiles: [
    '.claude/hooks/lib/quality-gate-steps.mjs',
    'scripts/setup-steps.mjs',
    '.claude/hooks/lib/comment-ratio-config.mjs',
  ],
};
