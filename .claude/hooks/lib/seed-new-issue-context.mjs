// Seedling's, overwritten on every apply -- local edits are lost. Project changes go to CLAUDE.md.
// PreToolUse Bash: quotes .seed/agents/docs/issue-tracker.md's own seed-new-issue.mjs bullet back as
// additionalContext before a real invocation, rather than duplicating (and risking drift from)
// the doc's text. See .claude/hooks/seed-new-issue-context.mjs for the CLI wrapper.
// Matches only a real invocation -- a looser substring match also fires on a command that
// merely mentions the name (a commit message, a `grep`), reproduced against this diff's own commit.
const SEED_NEW_ISSUE_INVOCATION = /\bnode\s+\S*seed-new-issue\.mjs\b|\bnpm run seed:new-issue\b/;
const DOC_BULLET = /^- `npm run seed:new-issue.*$/m;

export function planSeedNewIssueContext(command, docText) {
  if (!command || !SEED_NEW_ISSUE_INVOCATION.test(command)) return { inject: false };

  const match = DOC_BULLET.exec(docText ?? '');
  if (!match) return { inject: false };

  return { inject: true, context: match[0] };
}
