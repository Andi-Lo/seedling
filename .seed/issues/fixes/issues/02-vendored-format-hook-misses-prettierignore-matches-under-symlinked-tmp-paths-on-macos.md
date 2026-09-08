---
Title: Vendored format hook misses .prettierignore matches under symlinked tmp paths on macOS
Status: done
Blocked by: none
---

## What to build

Root cause: `.claude/hooks/format-and-index.mjs:25` passes the hook's raw `filePath` (from
`tool_input.file_path`) straight into `prettier.getFileInfo(filePath, { ignorePath:
'.prettierignore' })`. On macOS, `/tmp` and `/var` are symlinks to `/private/tmp` and
`/private/var`. A child process's `cwd` option gets resolved through the symlink by the OS, so
`process.cwd()` inside the hook process reports the fully-resolved `/private/...` form — but
`filePath` reaches the hook unresolved, still in `/var/...` or `/tmp/...` form. Prettier's ignore
matching computes the file's path relative to that resolved cwd, so the two forms don't share a
prefix and the relative path walks up through the filesystem root instead of collapsing to the
expected `scripts/lib/harness-file.mjs`-shaped pattern. The `.prettierignore` pattern never
matches, `info.ignored` comes back `false`, and a harness-class file that should be left
byte-for-byte alone gets formatted — silently reintroducing the exact drift
`.seed/issues/apply-ownership/issues/04-harness-paths-are-formatter-ignored-by-default.md` exists
to prevent.

This isn't a test-fixture-only quirk: any consumer whose repo (or a symlinked ancestor directory
of it) sits under a symlinked path on macOS hits the same mismatch for every real edit, not just
in tests using `os.tmpdir()`.

Fix `formatFile` in `.claude/hooks/format-and-index.mjs` to resolve `filePath` to its canonical
real path (`fs.promises.realpath`) once, and use that resolved path consistently for the
`getFileInfo` ignore check and the rest of the prettier pipeline, so it always agrees with the
already-resolved `process.cwd()`.

## Acceptance criteria

- [x] `.claude/hooks/lib/format-and-index.test.mjs`'s `leaves a file the .prettierignore covers
byte-for-byte unformatted` test passes on macOS when the temp repo is created under
      `os.tmpdir()` (a symlinked path via `/var` → `/private/var`)
