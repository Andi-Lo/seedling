/* eslint-disable */
// PreToolUse Bash: quotes .claude/skills/seed/docs/issue-tracker.md's own seed-new-issue.mjs bullet back as
// additionalContext before a real invocation, rather than duplicating (and risking drift from)
// the doc's text. `hooks/registry.mjs` runs it.
// Matches only a real invocation -- a looser substring match also fires on a command that
// merely mentions the name (a commit message, a `grep`), reproduced against this diff's own commit.
const SEED_NEW_ISSUE_INVOCATION = /\bseed\.mjs\s+new-issue\b|\bnpm run seed:new-issue\b/;
const DOC_BULLET = /^- `npm run seed:new-issue.*$/m;

export function planSeedNewIssueContext(command, docText) {
  if (!command || !SEED_NEW_ISSUE_INVOCATION.test(command)) return { inject: false };

  const match = DOC_BULLET.exec(docText ?? '');
  if (!match) return { inject: false };

  return { inject: true, context: match[0] };
}
