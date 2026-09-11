// Seedling's, overwritten on every apply -- local edits are lost. Project changes go to CLAUDE.md.
import { readFileSync } from 'node:fs';

// Shared by every .claude/hooks/*.mjs CLI wrapper to read the hook event JSON that Claude Code
// pipes in on stdin.
export function readStdin() {
  try {
    return readFileSync(0, 'utf8');
  } catch {
    return '';
  }
}
