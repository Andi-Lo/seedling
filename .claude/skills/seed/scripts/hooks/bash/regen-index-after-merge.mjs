/* eslint-disable */
// PostToolUse Bash: decide whether a just-run command was a merge/pull/rebase, so
// `hooks/registry.mjs` knows when to regenerate .seed/.local/INDEX.md.
// The file is gitignored, so an interactive merge/rebase/pull never puts it in conflict — but it
// also isn't touched by the operation itself, so without this hook it would sit stale (reflecting
// pre-merge ticket state) until the next ticket claim or issue-file edit regenerates it.
const MERGE_LIKE_COMMAND = /\bgit\s+(merge|pull|rebase)\b/;

export function shouldRegenIndexAfterCommand(command) {
  if (!command) return false;
  return MERGE_LIKE_COMMAND.test(command);
}
