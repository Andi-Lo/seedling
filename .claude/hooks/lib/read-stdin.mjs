import { readFileSync } from 'node:fs';

// Shared by every .claude/hooks/*.mjs CLI wrapper to read the hook event JSON (or, for
// report-gate-failure.mjs, plain failure text) that Claude Code pipes in on stdin.
export function readStdin() {
  try {
    return readFileSync(0, 'utf8');
  } catch {
    return '';
  }
}
