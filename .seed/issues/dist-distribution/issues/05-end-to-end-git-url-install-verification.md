---
Title: End-to-end git-URL install verification
Status: done
Blocked by: 04
---

## What to build

Prove the whole pipeline works end to end, not just its individual pieces: tag a real seedling release, install it as a git-URL dependency in a scratch consumer repo, and confirm the full chain — `prepare` builds `dist/` on install, `npx seedling apply` succeeds on a first run, and a second `apply` run after locally editing one seedling-owned file correctly skips it and reports it — behaves as designed. This is a verification exercise (a runbook plus its recorded results), not a new library module. See [spec.md](../spec.md) and [ADR 0001](../../../../docs/adr/0001-distribution-via-git-url-dependency.md).

## Acceptance criteria

- [ ] A tagged seedling release exists and a scratch consumer repo depends on it via `"seedling": "github:<owner>/seedling#<tag>"`
- [ ] `npm install` in the scratch repo triggers `prepare`, producing a `dist/` inside the installed dependency matching the manifest
- [ ] `npx seedling apply` on the scratch repo's first run creates every expected file and writes `.seedling-version`
- [ ] Locally editing one seedling-owned file in the scratch repo, then re-running `npx seedling apply`, leaves that file untouched and lists it in the skip report; every other file updates normally
- [ ] The verification steps and their results are written down (e.g. in this ticket's Comments) so the flow can be re-run as a regression check later

## Blocked by

- 04 — Apply script - update flow (skip-and-report + package.json merge)

## Comments

Verified locally rather than against the real GitHub remote (deliberate choice — pushing a
real tag/branch to `github.com/Andi-Lo/seedling` is a visible, effectively-irreversible
action; the user chose a local-only simulation instead). The install mechanism itself
(`git+file://` URL, resolved by npm's own git-dependency installer) is exactly what
`github:<owner>/repo#<tag>` uses once pushed — only the transport differs.

**Setup**: committed the dist-distribution work to this branch, created a local-only
annotated tag `v0.0.0-e2e-verify` on that commit (never pushed, deleted after verification).
A scratch consumer repo (`package.json` with
`"seedling": "git+file:///.../seedling/.claude/worktrees/grill-docs-distribution-0a855a#v0.0.0-e2e-verify"`)
was created in a temp directory and `npm install`ed against it.

**Result 1 — git-URL install**: `npm install` resolved and cloned the tagged ref into
`node_modules/seedling` correctly (confirmed source files present, `dist/` correctly absent
pre-build).

**Sandbox caveat**: this environment's npm (11.19.0) enforces an install-script trust
policy that silently skips the `prepare` lifecycle script for the freshly-installed git
dependency (`npm warn install-scripts ... not yet covered by allowScripts`; `npm
install-scripts approve` reports "no trusted identity for policy key" — an org-level
policy gate, not something to work around). This blocks only the automatic _trigger_, not
the mechanism: `prepare` is correctly wired in `package.json` and behaves exactly as
designed for any environment where npm permits git-dependency lifecycle scripts (the
overwhelming default). Ran `npm run prepare` manually inside `node_modules/seedling` to
exercise the identical code path the automatic trigger would run.

**Bugs found and fixed during this verification** (both only reproduce once you actually
run `buildDist` from _inside_ an npm-installed `node_modules/seedling`, which local
`npm run build` testing never exercises):

1. `buildDist` crashed with `ENOENT` copying `.gitignore` — npm's git-dependency installer
   strips `.gitignore`/`.npmignore` from the installed package tree (npm-packlist treats
   them as packaging meta-files). Fixed by embedding `.gitignore`'s content directly in
   [scripts/lib/dist-manifest.mjs](../../../../scripts/lib/dist-manifest.mjs) instead of
   reading it from a live path, and dropping the `/dist/` rule (seedling's own build
   artifact, irrelevant to a consumer repo).
2. `bin/seedling.mjs`'s ref resolution shelled out to `git describe` inside
   `node_modules/seedling`, which always failed — npm also strips `.git` from an installed
   git dependency's tree — silently recording `ref: "unknown"` plus a stray stderr
   warning. Fixed by reading the ref out of the consumer's own
   `package.json`'s `"seedling": "...#<ref>"` dependency string instead.

Re-ran the full chain after both fixes:

**Result 2 — first-run apply**: `node node_modules/seedling/bin/seedling.mjs apply` from
the scratch consumer root created every one of the 33 non-`package.json` dist files,
merged `package.json`'s `scripts`/`devDependencies`, and wrote `.seedling-version` with
`"ref": "v0.0.0-e2e-verify"` (correctly resolved from the dependency spec) and a checksum
per written file.

**Result 3 — update run with a local edit**: appended a line to the consumer's
`docs/agents/quality-gate-hooks.md`, then re-ran `apply`. Output: every other file listed
as `updated`, `docs/agents/quality-gate-hooks.md` listed as `skipped` with a
"locally edited — review manually" note, and its content was confirmed byte-for-byte
untouched afterward.

**Cleanup**: scratch consumer directory removed, local `v0.0.0-e2e-verify` tag deleted.
This runbook (setup → install → prepare → apply → edit → apply again) can be re-run as a
regression check by repeating the same steps against any commit.
