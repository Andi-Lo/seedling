---
Title: Text typed into a Bash command cannot land in a file, and the rule is written
Status: ready-for-agent
Blocked by: none
---

## What to build

The spec's guard for the shell forms, with its rule in text (user stories 1–5, 11–24, 26, 32, 34, and the deny half of 35; Implementation Decisions "What the guard reads", "A file redirect", "Command position", "Not a sandbox", "The deny reason", "The registry entry", "Platforms and Hosts", "The text rule", "The hooks doc").

What the spec does not say:

- **The rule lands with the first guard, not after it.** ADR 0007 makes the text the authority, so the _Writing_ bullet and the regenerated rules file ship in this ticket.
- **The denied forms split across two tickets.** This one denies the heredoc into a file, `cat` into a file, `tee` from the command, and `echo`/`printf` into a file. The inline script that writes a file and the in-place edit are 02's. The segmenter built here must already keep heredoc bodies and quoted strings out of command scanning, because 02's forms rely on it.
- **The off switch is 03's.** Until then the registry entry denies unconditionally; the hooks-doc row names what the guard denies and allows, and 03 adds the config key to it.

## Acceptance criteria

- [ ] A pure decision function, `planBashFileWriteGuard(command)` → `{ deny, reason }`, denies a heredoc or here-string into a file in either order (`cat > f <<'EOF'`, `cat <<EOF > f`, `cat >> f <<EOF`, `cmd <<< "x" > f`), `cat` with no file operand into a file, `tee` with a file operand fed by a heredoc, a here-string, or an upstream `echo`/`printf` or heredoc-fed `cat`, and `echo`/`printf` with a file redirect (`>`, `>>`, `&>`, `&>>`, `N>`, `N>>`).
- [ ] It allows a program's output into a file (`npm test > log.txt 2>&1`, `git diff > x.patch`), any redirect to `/dev/null`, `/dev/stdout` or `/dev/stderr`, descriptor duplication (`2>&1`, `>&2`), `git commit -F - <<'EOF'`, `git commit -F msg.txt`, `git commit -m "$(cat <<'EOF' ... EOF)"` whose body mentions `sed -i`, `echo x > f` and `writeFileSync`, `grep "a > b" f`, `cat a b > c`, `npm test | tee log.txt`, `node script.mjs`, and a command word that is only an argument to another command.
- [ ] A command word counts at a segment's start after optional `VAR=value` assignments, and as a path to the binary (`/usr/bin/printf`).
- [ ] A denial's reason names the matched form, states that a file's text goes through the Write or Edit tool and Bash only redirects a program's output, names the script-file route (Write a script file and run it with node), gives the why in one clause, ends with the command, and never mentions a config key.
- [ ] A `PreToolUse` registry entry on `Bash` returns the deny, on every platform, and a `dispatch('PreToolUse', ...)` test shows a heredoc into a file denied and the deny winning over the Bash noise trim on a command both match.
- [ ] The instructions source carries the rule as one bullet under `## Writing`, the rules file is regenerated with `seed.mjs rules`, and the rules-drift parity test passes.
- [ ] The quality-gate hooks doc's table has a `PreToolUse` / `Bash` row for the guard naming what it denies and what it allows.
- [ ] The evidence cases are tests: a heredoc whose text holds backticks and `${...}`, a `cat >>` append, and a heredoc writing source text with a `\n` escape.
