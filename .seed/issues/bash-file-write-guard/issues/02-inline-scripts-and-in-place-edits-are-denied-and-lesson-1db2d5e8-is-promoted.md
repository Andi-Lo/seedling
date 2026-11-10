---
Title: Inline scripts and in-place edits are denied, and lesson 1db2d5e8 is promoted
Status: ready-for-agent
Blocked by: 01
---

## What to build

The spec's remaining denied forms, "inline script that writes a file" and "in-place edit" (user stories 6–10; Implementation Decisions "Denied forms", "The Promoted lesson"), on 01's segmenter, and the tombstone that makes 1db2d5e8 seedling's first **Promoted lesson**.

What the spec does not say:

- **The tombstone waits for this ticket, not 01.** 1db2d5e8 names `node -` scripts as well as heredocs; only with this ticket's forms denied does the guard cover every form the lesson warns about.
- **A script's text is scanned for write calls; another command's heredoc body is not.** A heredoc fed to `node` or python is the script, so its body is read for a file-write API. 01's rule that a heredoc body is never scanned _as commands_ still holds.

## Acceptance criteria

- [ ] The guard denies "`node` with `-e`/`--eval`/`-p`/`--print`, `node -` or `node` fed a heredoc, or `python`/`python3`/`py` with `-c` or fed a heredoc, where the script text calls a file-write API": for node `writeFileSync`, `appendFileSync`, `writeFile`, `appendFile`, `createWriteStream`; for python `open(` with a `w`, `a` or `x` mode, `write_text(`, `write_bytes(`.
- [ ] It denies the same inline scripts "where the segment redirects the script's output into a file" (`node -e "console.log(...)" > f`).
- [ ] It denies "`sed` with `-i` in any spelling (`-i`, `-i.bak`, `--in-place`, combined short flags such as `-Ei`), `perl` with `-i` (`-i`, `-pi`, `-i.bak`)".
- [ ] It allows an inline script that writes no file (`node -e "console.log(process.version)"`, `python -c "print(1)"`), `sed` without `-i` (`sed -n '1,20p' f`), a script file run by path (`node script.mjs`, `python tool.py`), and a heredoc body that mentions `writeFileSync` fed to a command that is not an interpreter.
- [ ] Each new form's denial names it in the reason, and the evidence cases are tests: a `node -e` with `writeFileSync` and backtick spans, and a `sed -i` one-liner.
- [ ] `/seed remember` writes a tombstone superseding 1db2d5e8 in seedling's memory log, its reason naming the Bash file-write guard and the rules-file line, and `seed.mjs validate-memory` passes.
