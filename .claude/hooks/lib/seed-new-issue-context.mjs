// PreToolUse Bash: injects docs/agents/issue-tracker.md's own seed-new-issue.mjs bullet as
// additionalContext right before an about-to-run invocation of it, since both facts in that
// bullet (what --type does to the scaffolded body, and that the body is always written
// afterward with Write/Edit rather than through argv) are otherwise surfaced only to a session
// that already read the doc earlier. Quoting the doc's own line back — rather than duplicating
// its text here — is what keeps this from drifting out of sync with the fact it's copied from.
// Pure decision function — see .claude/hooks/seed-new-issue-context.mjs for the stdin/stdout CLI
// wrapper, which reads the doc file and injects its text as `docText`.
// Requires an actual invocation shape (`node .../seed-new-issue.mjs` or `npm run
// seed:new-issue`), not just the name appearing somewhere in the command -- a looser substring
// match also fires on a command that merely mentions the name (a commit message quoting it, a
// `grep` for it), which code-review caught by reproducing it against this very diff's own commit.
const SEED_NEW_ISSUE_INVOCATION = /\bnode\s+\S*seed-new-issue\.mjs\b|\bnpm run seed:new-issue\b/;
const DOC_BULLET = /^- `npm run seed:new-issue.*$/m;

export function planSeedNewIssueContext(command, docText) {
  if (!command || !SEED_NEW_ISSUE_INVOCATION.test(command)) return { inject: false };

  const match = DOC_BULLET.exec(docText ?? '');
  if (!match) return { inject: false };

  return { inject: true, context: match[0] };
}
