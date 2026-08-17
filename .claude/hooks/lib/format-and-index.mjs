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
