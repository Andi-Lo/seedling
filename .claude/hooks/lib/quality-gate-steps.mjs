// Yours. Seedling created this file once and never rewrites it -- edit freely.
//
// The Stop gate's ordered list of commands -- order matters, since the runner
// (.claude/hooks/run-quality-gate.mjs) executes them in sequence and stops at the first
// failure. This template ships as a single package with no typecheck or app-level test script,
// so add a typecheck step here (or edit the list some other way if you split into packages/*
// later -- add `npm --prefix packages/<name> run typecheck` / `test` steps back in).
// `skipIfUnchanged: true` skips a step whose result depends only on worktree state, once that
// state matches the signature from the last passing run (.claude/hooks/lib/gate-step-cache.mjs).
//
// `test:scripts` runs your own `*.test.mjs` files under scripts/lib, .claude/skills/seed/scripts/lib, .seed/ui,
// and .claude/hooks/lib -- it doesn't verify seedling itself. `test:scripts:consumer` does that;
// run it after installing or updating the seedling dependency.
export const GATE_STEPS = [
  { name: 'lint', command: 'npm run lint' },
  { name: 'issue frontmatter', command: 'node .claude/skills/seed/scripts/seed.mjs validate' },
  { name: 'memory log', command: 'node .claude/skills/seed/scripts/seed.mjs validate-memory' },
  { name: 'skills contract', command: 'node scripts/check-skills-contract.mjs' },
  { name: 'test:scripts', command: 'npm run test:scripts', skipIfUnchanged: true },
];
