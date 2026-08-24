// PostToolUse Bash: decide whether a just-run command was a merge/pull/rebase, so
// .claude/hooks/regen-index-after-merge.mjs knows when to regenerate .seed/issues/INDEX.md.
// `.gitattributes`'s `merge=union` on that file (see the .gitattributes header comment) keeps a
// conflicting merge from leaving markers, but a union merge's own output — every side's lines,
// duplicates included — is only ever an intermediate state, not the correct one; this hook is
// what turns it back into the correct one before it can reach a commit.
const MERGE_LIKE_COMMAND = /\bgit\s+(merge|pull|rebase)\b/;

export function shouldRegenIndexAfterCommand(command) {
  if (!command) return false;
  return MERGE_LIKE_COMMAND.test(command);
}
