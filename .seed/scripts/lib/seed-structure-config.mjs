// Yours. Seedling created this file once and never rewrites it -- edit freely.
//
// Tune the structural check (`npm run seed:check-structure`, also run by seed:close) here. It
// counts the files a branch added to each folder since its merge-base with the default branch.
// defaultLimit applies to every folder; folderLimits overrides it for an exact folder path.
// exempt silences both warnings for folders matching a glob (`*` within one segment, `**`
// across any depth) and must say why, so every exception is a reviewable change.
export const STRUCTURE_CONFIG = {
  defaultLimit: 7,
  folderLimits: {},
  exempt: [
    {
      glob: '.seed/issues/**',
      reason: "Tracker data, not code: a feature's tickets accumulate in one folder by design.",
    },
  ],
};
