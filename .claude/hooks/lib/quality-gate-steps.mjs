// Stop gate: the ordered list of commands the quality gate runs — order matters, since the
// runner (.claude/hooks/run-quality-gate.mjs) executes them in sequence and stops at the first
// failure. Pure data. This is the project-specific reconfiguration surface .seed/agents/docs/
// quality-gate-hooks.md points to: this template ships as a single package with no typecheck
// or app-level test script, so edit this list directly if you split into packages/* later (add
// `npm --prefix packages/<name> run typecheck` / `test` steps back in) or add a typecheck step
// of your own.
export const GATE_STEPS = [
  { name: 'lint', command: 'npm run lint' },
  { name: 'issue frontmatter', command: 'node .seed/scripts/seed-validate-issues.mjs' },
  { name: 'memory log', command: 'node .seed/scripts/seed-validate-memory.mjs' },
  { name: 'skills contract', command: 'node scripts/check-skills-contract.mjs' },
  { name: 'test:scripts', command: 'npm run test:scripts' },
];
