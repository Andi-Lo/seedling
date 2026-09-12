// Yours. Seedling created this file once and never rewrites it -- edit freely.
//
// The Stop gate's ordered list of commands -- order matters, since the runner
// (.claude/hooks/run-quality-gate.mjs) executes them in sequence and stops at the first
// failure. This template ships as a single package with no typecheck or app-level test script,
// so add a typecheck step here (or edit the list some other way if you split into packages/*
// later -- add `npm --prefix packages/<name> run typecheck` / `test` steps back in).
// `skipIfUnchanged: true` lets a step skip when the worktree matches the signature recorded the
// last time it passed here (.claude/hooks/lib/gate-step-cache.mjs) -- only worth it for a step
// expensive enough, and stable enough across an unrelated edit, for the cache to pay for itself.
// `test:scripts` tests your own code (any `*.test.mjs` you add under scripts/lib, .seed/scripts/lib,
// .seed/ui, or .claude/hooks/lib) -- it does not verify seedling itself. `npm run test:scripts:consumer`
// does that instead; run it whenever you install or update the seedling dependency.
export const GATE_STEPS = [
  { name: 'lint', command: 'npm run lint' },
  { name: 'issue frontmatter', command: 'node .seed/scripts/seed-validate-issues.mjs' },
  { name: 'memory log', command: 'node .seed/scripts/seed-validate-memory.mjs' },
  { name: 'skills contract', command: 'node scripts/check-skills-contract.mjs' },
  { name: 'test:scripts', command: 'npm run test:scripts', skipIfUnchanged: true },
];
