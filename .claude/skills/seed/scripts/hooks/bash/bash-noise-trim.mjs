/* eslint-disable */
// PreToolUse Bash: append `2>&1 | tail -n 150` to noisy, unpiped test/build commands so their
// output doesn't flood the transcript. Pure decision function — see
// `hooks/registry.mjs` for where it runs.
export function planBashNoiseTrim(command) {
  if (!command) return { trim: false };

  const noisy = /npm (run )?(test|build)|vitest|jest|tsc\b/.test(command);
  const hasPipe = /\|/.test(command);
  if (!noisy || hasPipe) return { trim: false };

  return { trim: true, updatedCommand: `${command} 2>&1 | tail -n 150` };
}
