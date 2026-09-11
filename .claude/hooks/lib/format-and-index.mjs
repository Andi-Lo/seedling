// Seedling's, overwritten on every apply -- local edits are lost. Project changes go to CLAUDE.md.
// PostToolUse Write|Edit: decide which best-effort commands to run for a touched file
// (prettier always, eslint for .ts/.mjs/.js, INDEX.md regen for ticket files). Pure planning
// function — see .claude/hooks/format-and-index.mjs for the CLI wrapper that actually runs
// prettier/eslint/seed-index.mjs.
import { normalizeSlashes, isTicketFilePath } from './paths.mjs';

export function planFormatAndIndex(filePath) {
  if (!filePath) return { format: false, lint: false, regenIndex: false };

  const lint = /\.(ts|mjs|js)$/.test(normalizeSlashes(filePath));
  const regenIndex = isTicketFilePath(filePath);

  return { format: true, lint, regenIndex };
}

// Runs one best-effort step (format or lint) while telling apart the one failure that must never
// be silent from every other one that must stay silent: `loadModule` failing means the tool
// itself isn't installed — an environment fault the SessionStart preflight (session-start.mjs)
// exists to catch before the first edit, so it's worth surfacing here too in case it's reached
// anyway. `run` throwing (a real prettier/eslint invocation against the file) is the tool
// working correctly and still failing on this file's content — a `try {} catch {}` genuinely has
// no better option there, so it stays swallowed.
export async function runBestEffortStep(loadModule, run) {
  let mod;
  try {
    mod = await loadModule();
  } catch {
    return { missingTool: true };
  }
  try {
    await run(mod);
  } catch {
    // Best-effort: a formatting/lint failure on this file's content must never block the turn.
  }
  return { missingTool: false };
}
