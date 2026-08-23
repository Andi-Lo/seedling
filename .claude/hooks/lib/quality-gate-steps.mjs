// Stop gate: the ordered list of commands the quality gate runs — order matters, since the
// runner (.claude/hooks/run-quality-gate.mjs) executes them in sequence and stops at the first
// failure. Pure data.
export const GATE_STEPS = [
  { name: 'lint', command: 'npm run lint' },
  { name: 'issue frontmatter', command: 'node .seed/scripts/seed-validate-issues.mjs' },
  {
    name: 'bikepacking-mcp typecheck',
    command: 'npm --prefix packages/bikepacking-mcp run typecheck',
  },
  { name: 'web typecheck', command: 'npm --prefix packages/web run typecheck' },
  { name: 'test:scripts', command: 'npm run test:scripts' },
  { name: 'bikepacking-mcp tests', command: 'npm --prefix packages/bikepacking-mcp test' },
  { name: 'web tests', command: 'npm --prefix packages/web test' },
];
