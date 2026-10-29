# Apply ownership

> Snapshot — written at `e5a43e3`, `2026-09-03`. Living reference: `.seed/issues/apply-ownership/spec.md` and the README's "Updating later" section.

## Why

`seedling apply` used to treat every shipped file the same way. Any local difference, whether an edit the consumer made on purpose, a formatter pass, or a file that predated the base store, ended up as a `skipped` line. A real consumer (velato) had 16 such skips, 13 of them files that could never merge because no base was ever recorded. The consumer's only fix was to copy files out of `node_modules` by hand. The recovery recipe was in the README because the tool had no answer of its own.

## What

Every shipped path now carries an ownership class, and apply's report names exactly what it did to each file in a fixed vocabulary. Three new commands give the consumer a way to act on each outcome: `seedling diff <path>`, `seedling apply --force` / `--interactive`, and `seedling backfill-base`. Seedling's own instructions leave the consumer's `CLAUDE.md` for a rules file, with `seedling migrate claude-md` to clean up the legacy layout. Test files stop shipping into the consumer's tree. Out of scope: pruning files a previous apply wrote, and any automatic apply on install.

Entry points: `bin/seedling.mjs` (all commands), `applyDist` in `scripts/lib/dist-apply.mjs`, the `MANIFEST` in `scripts/lib/dist-manifest.mjs`.

## How

**Ownership classes.** The manifest labels each shipped path `harness` (seedling's, always overwritten), `config` (created once, then the consumer's), `merge` (shared, three-way merged), or `package` (`package.json`, key-merged). The default is `harness`; `CONFIG_OVERRIDES` and `MERGE_OVERRIDES` name the exceptions. `manifest-coverage.test.mjs` fails the build if a shipped path resolves to no class or two. This was chosen over per-file flags on each manifest entry so that the class question stays separate from the tier question (copy, stub, directories).

**Classification against the marker and base store.** `applyDist` reads `.seedling-version`, which maps each path to the hash it recorded at the last apply, and the base store under `.seedling/base/<hash>`. For each shipped path it compares three things: the target's content, the recorded hash, and the incoming content. The class decides what a mismatch means. A harness file that differs is `overwrote`; a config file that differs is `kept` (and `default-changed` if the shipped default moved too); a merge file goes through `git merge-file` and lands as `merged` or `conflict`. A file present in the target but never recorded is a `collision`. Hashes are taken over CRLF-normalized bytes so a Windows working tree does not read as edited.

**Conflicts go to a side directory.** A merge that fails writes its marker-laden blend to `.seedling/conflicts/<path>` (gitignored) and leaves the target file alone. The consumer's tree never holds conflict markers.

**Resolution is a pluggable pass.** `applyDist` takes an optional `resolve` callback, called once per `conflict`, `collision`, and `kept` entry, returning `overwrite` or `keep`. `--force` supplies a resolver from a path list (`force-resolver.mjs`); `--interactive` supplies a readline prompt loop (`interactive-resolver.mjs`). Without a resolver, apply is synchronous and behaves as before. The callback shape means a scripted resolver in a test and the CLI prompt share one code path.

**Backfilling a base.** `backfill-base` builds the installed package's dist (the version the consumer is about to bump from), and records its content as the marker hash and base blob for named paths, or for every marker-less path whose target content matches under `--matching`. Content that differs is refused unless named. After a backfill, the next apply can three-way merge where it previously reported `conflict`.

**Instructions in a rules file.** Seedling's agent instructions ship as `.claude/rules/seedling.md` (harness class), which Claude Code loads alongside `CLAUDE.md`. The shipped `CLAUDE.md` is a config-class stub. Apply prints a hint when a consumer's `CLAUDE.md` still holds seedling's legacy section headings; `migrate claude-md` removes exactly those sections, matched byte-for-byte against the installed version's shipped text, and refuses to touch a lightly edited one.

**Tests stay in the package.** No `*.test.mjs` ships. The consumer's `test:scripts` becomes `node node_modules/seedling/scripts/run-consumer-tests.mjs`, which runs the hook, tracker, UI, and consumer-script tests from the installed package's own tree (`consumer-test-suite.mjs` computes the list as glob minus exclusions).

## Key files

- `scripts/lib/dist-manifest.mjs` → tiers, classes, and the shipped `.gitignore` stub.
- `scripts/lib/dist-build.mjs` → `ownershipClass`, coverage checks, formatter-ignore transforms for shipped `.prettierignore` and `eslint.config.js`.
- `scripts/lib/dist-apply.mjs` → `applyDist`, `planApply`, the resolver contract, marker and base-store helpers, `diffAgainstShipped`.
- `scripts/lib/backfill-base.mjs`, `scripts/lib/migrate-claude-md.mjs` → the two migration commands.
- `scripts/lib/force-resolver.mjs`, `scripts/lib/interactive-resolver.mjs` → the two resolvers.
- `scripts/lib/unified-diff.mjs` → dependency-free diff used by `diff` and the interactive `d` answer.
- `scripts/lib/consumer-test-suite.mjs`, `scripts/run-consumer-tests.mjs` → the consumer's test command.
- `bin/seedling.mjs` → command parsing and the report printer.

## How to exercise it

Run from the branch checkout. Each step mirrors an acceptance criterion.

1. `npm run test:scripts` runs the full suite (644 tests). `npm run lint` and `npm run format:check` complete the gates.
2. Dry-run against a consumer without writing anything: `cd <consumer> && node <seedling>/bin/seedling.mjs apply --dry-run`. Every line starts with one vocabulary word; no line says `skipped`.
3. Edit a harness file in a scratch consumer (say `.claude/hooks/lib/run-quality-gate.mjs`) and apply. It reports `overwrote`, and your edit is gone.
4. Edit a config file (`eslint.config.js`) and apply with `--dry-run`. It reports `kept`. Change the shipped default and it reports `default-changed`; `seedling diff eslint.config.js` shows the difference.
5. Edit `.gitignore` on lines seedling also changes and apply. It reports `conflict`, the tree holds no markers, and `.seedling/conflicts/.gitignore` holds the blend. `seedling apply --force .gitignore` takes the incoming version; `--interactive` prompts with overwrite, keep, or diff.
6. In a consumer whose marker lacks an entry for an unchanged file, run `seedling backfill-base --matching`, then apply a version that changes other lines of that file. It reports `merged` where it reported `conflict` before.
7. In a consumer whose `CLAUDE.md` still has seedling's sections, apply prints one hint. `seedling migrate claude-md` removes those sections and leaves the rest byte-identical; run it again and it reports nothing to do.
8. Run `npm run test:scripts:installed`. It copies the package to a directory with no `.git` and runs `node scripts/run-consumer-tests.mjs` there. It passes. `npm run release` runs the same check before it tags.

Verify the rules file live: start a new Claude Code session in this repo and confirm the instructions from `.claude/rules/seedling.md` are in effect. That check cannot run from inside a session, so ticket 10 left it to you.

## Concepts glossary

- **Ownership class** — which party may change a shipped file after the first apply: harness, config, merge, or package.
- **Base** — the content recorded at the last apply, stored under `.seedling/base/<hash>`, the third input to a three-way merge.
- **Collision** — a file in the target that seedling ships but never recorded, so apply cannot tell whose it is.
- **Kept** — a config-class file left as the consumer has it.
- **Default-changed** — a kept file whose shipped default has moved since the consumer received it.
- **Conflict** — a merge-class file whose edits overlap the incoming change; the blend lives in the conflicts directory.

## Further reading

- `.seed/issues/apply-ownership/spec.md` — the feature spec and its user stories.
- `docs/adr/0001-distribution-via-git-url-dependency.md` — distribution model, with the dated note narrowing the customisation consequence to merge-class conflicts.
- `docs/adr/0002-*.md` — dependency-free scripts, with `git merge-file` as the one exception.
- `docs/adr/0003-*.md` — building dist from the installed package at apply time.
- `CONTEXT.md` — glossary entries for the terms above.
