// Yours. Seedling created this file once and never rewrites it -- edit freely.
//
// `npm run setup` runs seedling's own install steps first, unchanged, then
// every step listed here, in order — the same shape as `.claude/hooks/lib/quality-gate-steps.mjs`
// for the quality gate. Add a project-specific setup step (a browser install, a database seed)
// here instead of editing `scripts/setup.mjs` or `scripts/lib/setup.mjs`: those are seedling's
// and get overwritten on every `npx seedling apply`, but this file survives every apply untouched.
//
// A step is `{ label, command, args, cwd }` — `label` is the line printed before it runs,
// `command`/`args` are passed straight to Node's `spawnSync`, and `cwd` is the directory it runs
// in (usually your repo root). A failing step (non-zero exit) stops the run right there.
//
// Example:
// export const SETUP_STEPS = [
//   { label: 'Installing browsers', command: 'npx', args: ['playwright', 'install'], cwd: '.' },
// ];
export const SETUP_STEPS = [];
