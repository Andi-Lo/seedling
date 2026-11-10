---
State: effort
---

## Problem Statement

Agents keep writing files' text through Bash, and the result is broken files and skipped checks.

- **The lesson does not hold.** easy-crit's lesson against it was sharpened four times in two days (0e85a4b7 → 48380e25 → d59825c5 → a14ae890 / f7bee438) and applied 8 times, and agents still hit the pitfall: `node -e` dropped backtick spans, a heredoc ended early on backticks and ran half a command, and `sed` one-liners corrupted text. Seedling's own log carries the same lesson (1db2d5e8): a backslash escape written through a heredoc arrives as a real line break and leaves a syntax error.
- **The shell garbles inline text.** Text typed into a command passes through shell quoting before it reaches the file: backslashes, backticks, `${...}` and nested quotes change or end the command, and `echo` and `printf` treat escapes differently from shell to shell.
- **A Bash write skips every edit hook.** The `.env` edit block, the ticket-creation guard, the format hook, the comment-ratio gate and the ticket Status check watch only the Write and Edit tools. `cat > .env <<EOF` passes all of them today, on every platform.

A lesson that keeps missing after repeated sharpening needs a guard. This is seedling's first **Promoted lesson**.

## Solution

A `PreToolUse` guard on Bash denies a command that writes text typed into the command into a file, and its reason tells the agent to use the Write or Edit tool, or to Write a script file and run it with node. One line of always-loaded text states the same rule, so a Host without hooks still carries it.

- **Denied:** text authored in the command landing in a file — a heredoc into a file, `cat >`/`>>` fed from the command, `tee` fed a heredoc or `echo`, `echo`/`printf` into a file, an inline `node`/python script that writes a file, and `sed -i`/`perl -i`.
- **Allowed:** a program's output redirected to a file (`npm test > scratch.log 2>&1`, `git diff > x.patch`), any redirect to `/dev/null`, a heredoc fed to a command that writes no file (`git commit -F - <<EOF`, `git commit -m "$(cat <<'EOF' ... EOF)"`), and running a script file (`node script.mjs`).
- **The rule in one sentence:** a file's text goes through Write or Edit; Bash only redirects a program's output.
- **Every platform, on by default.** A project turns it off with a committed `"guards": { "bashFileWrite": false }` in `.seed/config.json`; there is no env-var or per-command bypass.
- **The lesson retires.** Seedling tombstones 1db2d5e8 with a reason naming the guard.

## User Stories

1. As an agent about to write a new file with `cat > file <<'EOF'`, I want the call denied before it runs, so that backticks or `${...}` in the text cannot end the heredoc early and run half a command.
2. As an agent about to append to a file with `cat >> file <<EOF`, I want the same denial, so that an append goes through Edit and keeps its escapes.
3. As an agent writing a file with `cat <<EOF > file`, the redirect after the heredoc marker, I want it denied like the other order, so that word order does not decide whether I am caught.
4. As an agent about to run `tee file <<EOF` or `echo "..." | tee file`, I want it denied, so that `tee` is not a side door around the rule.
5. As an agent about to run `echo "..." > file` or `printf '...' >> file`, I want it denied, so that escape handling that differs between shells cannot garble the text.
6. As an agent about to run `node -e "fs.writeFileSync(...)"`, I want it denied, so that nested quotes and backticks inside the script cannot break it.
7. As an agent about to pipe a heredoc into `node -` or `node` whose script writes a file, I want it denied, so that the script's own escapes reach node intact by being a file I wrote.
8. As an agent about to run `python -c "open('f', 'w').write(...)"` or a python heredoc script that writes a file, I want it denied, so that python is not a side door either.
9. As an agent about to run `sed -i 's/a/b/' file` or `perl -pi -e ... file`, I want it denied, so that a one-line replacement goes through Edit, whose diff shows what changed.
10. As an agent whose inline script prints text that is redirected into a file (`node -e "console.log(...)" > file`), I want it denied, so that inline-authored text cannot reach a file by redirect.
11. As an agent denied by the guard, I want the reason to say to use Write or Edit, or to Write a script file and run it with node, so that I know the next step without guessing.
12. As an agent making one scripted change across many files, I want the reason to name the script-file route, so that I keep a scripted edit without inline quoting.
13. As an agent, I want the denial reason to name the form it matched, so that I can tell which part of a long command tripped it.
14. As an agent redirecting test output to a scratch log (`npm test > log.txt 2>&1`), I want the call to run, so that capturing a program's output stays a Bash job.
15. As an agent saving a diff or a listing (`git diff > x.patch`, `ls > files.txt`), I want the call to run, so that program output still goes to files.
16. As an agent discarding output (`> /dev/null`, `2>/dev/null`, `&>/dev/null`), I want the call to run, so that silencing a command never trips the guard.
17. As an agent committing with `git commit -F - <<'EOF'` or `git commit -m "$(cat <<'EOF' ... EOF)"`, I want the call to run, so that the commit idiom the harness uses keeps working.
18. As an agent committing with `git commit -F msg.txt`, I want the call to run, so that reading a message file is never mistaken for writing one.
19. As an agent whose commit message or heredoc body mentions `sed -i`, `echo x > f` or `writeFileSync`, I want the call to run, so that text about a write is never mistaken for a write.
20. As an agent whose quoted argument holds a `>` (`grep "a > b" file`), I want the call to run, so that a quoted character is never read as a redirect.
21. As an agent concatenating files (`cat a.txt b.txt > c.txt`), I want the call to run, so that copying existing text between files stays a Bash job.
22. As an agent running a script file I wrote (`node scripts/rewrite.mjs`), I want the call to run, so that the script-file route the denial recommends works.
23. As an agent piping a program's output through `tee` (`npm test | tee log.txt`), I want the call to run, so that watching and saving output at once still works.
24. As an agent on macOS or Linux, I want the same guard as on Windows, so that the edit hooks are never skipped and the rule reads the same on every machine.
25. As an agent on pi, whose shell tool the Host shim names `Bash`, I want the same denial, so that Host parity holds.
26. As an agent on a Host without hooks, I want the rule in the always-loaded rules file, so that I follow it with no guard behind it.
27. As a consumer maintainer whose workflow needs Bash file writes, I want to turn the guard off with `"guards": { "bashFileWrite": false }` in `.seed/config.json`, so that the decision is committed and visible in review.
28. As a consumer maintainer, I want a config that never mentions `guards` to keep the guard on, so that a new release protects projects that set nothing.
29. As a consumer maintainer who sets other `guards` keys in a later release, I want the section merged one level deep like the others, so that setting one guard keeps every other default.
30. As a seedling maintainer, I want no env var and no per-command marker that bypasses the guard, so that the only way past it is a change a human reviews.
31. As a seedling maintainer, I want the denial reason never to mention the off switch, so that an agent reaches for Write or Edit, not the config.
32. As a seedling maintainer, I want the guard listed in the hooks table of the quality-gate hooks doc with its config key, so that a consumer finds what denied a call and how to turn it off.
33. As a seedling maintainer, I want lesson 1db2d5e8 tombstoned with a reason naming the guard, so that the Lesson catalog no longer carries a rule the guard and the rules file now hold.
34. As a seedling maintainer, I want the guard's matching table tested as a pure function, so that a new denied or allowed form costs one test line.
35. As a seedling maintainer, I want one dispatch-level test of the deny and one of the off switch, so that the registry wiring and the config read are covered where agents meet them.

## Seams

- **The guard's pure decision function**, `planBashFileWriteGuard(command)` → `{ deny, reason }`. The whole matching table — every denied form, every allowed form, and text inside another command's heredoc body or quoted argument — is tested here. Prior art: the unbounded-find guard's tests. Chosen because the table is large and each row is one string in, one verdict out; testing it through dispatch would spawn nothing new and only slow each row down.
- **`dispatch('PreToolUse', payload)`**, the seam the registry is already tested through. It covers that a Bash file write is denied through the hook, that the deny wins over the Bash noise trim and the new-issue context, and that `"guards": { "bashFileWrite": false }` lets the call through. Prior art: the dispatch tests that deny an unbounded find and that honour a comment-ratio exemption from `.seed/config.json`.

The text rule needs no new seam: the rules-drift parity test already fails when the generated rules file drifts from its source.

## Placement

- **Area.** The Seed bundle's `hooks` feature, as a guard beside the unbounded-find guard and the `.env` edit block, wired through the hook registry.
- **Interface.** Two things: `planBashFileWriteGuard(command)` with its `PreToolUse` registry entry on `Bash`, and the consumer config key `guards.bashFileWrite`, a new section in the consumer config defaults.
- **Conventions it follows.** ADR 0002's split of a pure decision function from its registry wiring; ARCHITECTURE.md's by-feature folders under the bundle's scripts; the consumer config's one-level-deep section merge; every hook listed in the quality-gate hooks doc's table; ADR 0007's text-first rule, with the rule written in the instructions source the rules file is generated from.

## Implementation Decisions

- **What the guard reads.** It splits the command into segments at `;`, `&&`, `||`, `|` and newlines outside quotes and heredoc bodies. A heredoc body belongs to the segment whose `<<` opened it and is never scanned as commands; a quoted string is never scanned for redirects. Command substitution `$(...)` is a nested command line read by the same rules, so `git commit -m "$(cat <<'EOF' ... EOF)"` is a heredoc fed to `cat` with no file redirect: allowed.
- **A file redirect** is `>`, `>>`, `&>`, `&>>` or `N>`/`N>>` with a target other than `/dev/null`, `/dev/stdout` or `/dev/stderr`. A descriptor duplication (`2>&1`, `>&2`) is not a file redirect.
- **Denied forms**, each with its own short name for the reason:
  - **heredoc into a file**: a segment with a heredoc or here-string (`<<`, `<<-`, `<<<`) and a file redirect, in either order, whatever the command.
  - **`cat` into a file**: `cat` with no file operand (reading the command's stdin) and a file redirect.
  - **`tee` from the command**: `tee` with a file operand fed by a heredoc or here-string, or by an upstream `echo`, `printf` or heredoc-fed `cat` segment in the same pipeline.
  - **`echo`/`printf` into a file**: either command with a file redirect.
  - **inline script that writes a file**: `node` with `-e`/`--eval`/`-p`/`--print`, `node -` or `node` fed a heredoc, or `python`/`python3`/`py` with `-c` or fed a heredoc, where the script text calls a file-write API — for node `writeFileSync`, `appendFileSync`, `writeFile`, `appendFile`, `createWriteStream`; for python `open(` with a `w`, `a` or `x` mode, `write_text(`, `write_bytes(` — or where the segment redirects the script's output into a file.
  - **in-place edit**: `sed` with `-i` in any spelling (`-i`, `-i.bak`, `--in-place`, combined short flags such as `-Ei`), `perl` with `-i` (`-i`, `-pi`, `-i.bak`).
- **Command position.** A command word counts only at the start of a segment, after optional `VAR=value` assignments; `sed` as an argument to another command is not `sed`. An absolute or relative path to the binary (`/usr/bin/sed`) counts as the binary.
- **Not a sandbox.** The guard targets the habitual forms agents reach for. A write wrapped in `bash -c "..."`, `eval`, or a variable holding the command is out of reach, and that is accepted: the rule in text covers it.
- **The deny reason** names the matched form, states the rule — a file's text goes through the Write or Edit tool; Bash only redirects a program's output — gives the two routes, Write or Edit, or Write a script file and run it with node, gives the why in one clause (shell quoting garbles backslashes, backticks and quotes, and a Bash write skips the edit hooks), and ends with the command, as the unbounded-find guard's reason does. It never names the off switch.
- **The registry entry** is a `PreToolUse` hook on `Bash`, placed with the other Bash guards ahead of the noise trim and the new-issue context. It reads `readConsumerConfig(root).guards.bashFileWrite` and returns nothing when that is `false`; any other value, or no `guards` section, keeps the guard on.
- **Consumer config.** The defaults gain a `guards` section, `{ bashFileWrite: true }`, merged one level deep like `gate`, `commentRatio`, `setup` and `structure`. An invalid `.seed/config.json` already makes `readConsumerConfig` throw, and a throwing hook contributes nothing; the guard inherits that and adds no handling of its own.
- **Platforms and Hosts.** The guard runs on every platform. It reaches every Host whose shell tool arrives at the dispatcher as `Bash`: Claude Code through the Frozen hook block, pi through its Host shim's `bash` → `Bash` mapping.
- **The text rule.** The instructions source gains one bullet under `## Writing`: a file's text goes through the Write or Edit tool; Bash only redirects a program's output, and a scripted change is a script file run with node. `seed.mjs rules` regenerates the rules file from it.
- **The hooks doc.** The quality-gate hooks doc's table gains a `PreToolUse` / `Bash` row for the guard, naming what it denies, what it allows, and the `guards.bashFileWrite` off switch.
- **The Promoted lesson.** Once the guard and the text rule land, `/seed remember` writes a tombstone superseding 1db2d5e8 in seedling's memory log, its reason naming the guard and the rules-file line.

## Testing Decisions

- **A good test feeds a command string and asserts the verdict**, plus, for denials, that the reason names the form and the Write or Edit route. It never reaches into the segmenter or the regexes; renaming an internal changes no test.
- **The pure function's tests** carry one case per denied form and one per allowed form listed above, including the forms from the evidence: a heredoc whose text holds backticks and `${...}`, a `node -e` with `writeFileSync`, a `sed -i` one-liner, a `cat >>` append, and the `\n`-in-a-heredoc case behind 1db2d5e8. The allowed cases include `git commit -F -` with a heredoc, `git commit -m "$(cat <<'EOF' ... EOF)"` with `sed -i` and `> f` in the message body, `npm test > log 2>&1`, `cmd 2>/dev/null`, `grep "a > b" f`, `cat a b > c`, `npm test | tee log`, and `node script.mjs`. Prior art: the unbounded-find guard's test file.
- **The dispatch tests** cover the deny through `dispatch('PreToolUse', ...)`, the deny winning over the noise trim on a command both match, and the off switch from a temporary `.seed/config.json`. Prior art: the dispatch tests for the unbounded find and the comment-ratio exemption.
- **The consumer config defaults** are covered by the dispatch test with no config file, which must deny; the merge needs no test of its own beyond the existing ones.
- **The text rule** is covered by the existing rules-drift parity test after `seed.mjs rules` regenerates the rules file.

## Out of Scope

- **The PowerShell tool.** No lesson or Trackback shows an agent writing a file through PowerShell; `Set-Content` and here-strings stay unguarded until one does.
- **Writes hidden behind `bash -c`, `eval`, variables or scripts the agent did not write in the command.** The guard is not a sandbox; the text rule covers them.
- **A Lesson sweep verdict that proposes promotion.** One Promoted lesson is too few to set a threshold; the sweep keeps its three verdicts.
- **easy-crit's own lesson chain.** Seedling writes only paths it owns (ADR 0010). easy-crit tombstones a14ae890 and f7bee438 itself once it syncs the release that ships the guard.
- **Copilot's shell tool name.** If Copilot's shell tool reaches the dispatcher under another name, the text rule carries the rule there until a separate change maps it.

## Further Notes

- **Promoted lesson** is defined in `CONTEXT.md`. 1db2d5e8 is the first; easy-crit's chain is the evidence that prompted it.
- The guard denies on every platform although the garbling was seen on Windows: skipping the edit hooks is a fault everywhere, and a rule that differs by platform is one more thing for an agent to keep track of.
- The off switch is a committed config key and nothing else, so turning the guard off is always a reviewed decision.
