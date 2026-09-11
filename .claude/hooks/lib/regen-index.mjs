// Seedling's, overwritten on every apply -- local edits are lost. Project changes go to CLAUDE.md.
import { execFileSync } from 'node:child_process';

// Shared by format-and-index.mjs and regen-index-after-merge.mjs — both regenerate
// .seed/issues/INDEX.md the same way, best-effort: a regen failure here must never block the
// turn (format-and-index.mjs's own edit already succeeded; regen-index-after-merge.mjs's own
// merge/pull/rebase already ran).
export function regenIndex() {
  try {
    execFileSync('node', ['.seed/scripts/seed-index.mjs'], { stdio: 'ignore' });
  } catch {
    // Best-effort: swallowed by design, see module header above.
  }
}
