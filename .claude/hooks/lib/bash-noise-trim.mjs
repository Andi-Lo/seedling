// Seedling's, overwritten on every apply -- local edits are lost. Project changes go to CLAUDE.md.
// PreToolUse Bash: append `2>&1 | tail -n 150` to noisy, unpiped test/build commands so their
// output doesn't flood the transcript. Pure decision function — see
// .claude/hooks/bash-noise-trim.mjs for the stdin/stdout CLI wrapper.
export function planBashNoiseTrim(command) {
  if (!command) return { trim: false };

  const noisy = /npm (run )?(test|build)|vitest|jest|tsc\b/.test(command);
  const hasPipe = /\|/.test(command);
  if (!noisy || hasPipe) return { trim: false };

  return { trim: true, updatedCommand: `${command} 2>&1 | tail -n 150` };
}
