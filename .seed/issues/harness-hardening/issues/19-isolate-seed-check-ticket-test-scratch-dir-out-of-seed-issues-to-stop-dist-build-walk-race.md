---
Title: Isolate seed-check-ticket test scratch dir out of .seed/issues to stop dist-build walk race
Status: done
Blocked by: none
---

## What to build

`npm run test:scripts` fails intermittently with an ENOENT during a real build:

```
✖ a real build ships a non-empty .nvmrc
  Error: ENOENT: no such file or directory, scandir '.../.seed/issues/seed-check-ticket-test-scratch'
      at listFilesRecursive (scripts/lib/dist-build.mjs:12/18)
```

Root cause is a test-isolation race. `seed-check-ticket.test.mjs` created its scratch
tickets under `.seed/issues/seed-check-ticket-test-scratch/` and removed the tree in its
`after` hook. `dist-build.test.mjs`'s real-build tests call `buildDist({ sourceDir: repoRoot })`,
whose `listFilesRecursive` walks `.seed/issues/` recursively. Run concurrently under
`node --test`, the walk hits the scratch dir after the `after` hook unlinks it but mid-`scandir`,
throwing ENOENT. A clean re-run passes — a flake, not a regression.

Two suites shared this anti-pattern — `seed-check-ticket.test.mjs` and
`seed-new-issue.test.mjs` — each the lone kind writing scratch state inside the walked
tree while every other transient-dir test already uses `mkdtempSync(os.tmpdir())`. The
race surfaces from whichever one the walk happens to catch mid-cleanup. Move both out:

- `seed-check-ticket.mjs` reads whatever path it is handed, so its test writes scratch
  tickets straight into an OS temp dir.
- `seed-new-issue.mjs` resolves `.seed/issues/` relative to its cwd, so its test runs the
  script with `cwd` set to a throwaway temp root (and an absolute script path) instead of
  the repo root.

Production `buildDist` is left untouched — it has no reason to tolerate ENOENT for
directories that only ever existed inside a test.

## Acceptance criteria

- [x] `seed-check-ticket.test.mjs` creates its scratch tickets under an OS temp dir (`mkdtempSync(os.tmpdir())`), not under `.seed/issues/`
- [x] `seed-new-issue.test.mjs` runs the script against a temp working root, writing no scratch feature dir under the repo's `.seed/issues/`
- [x] Both suites remove their scratch tree in the `after` hook, leaving no residue under `.seed/issues/`
- [x] `npm run test:scripts` passes across repeated runs
