# Bootstrap a fresh project with seedling

Paste the prompt below into a Claude Code session after filling in the values at the top. The target folder may be empty, hold a `package.json`, or not exist yet.

---

Bootstrap a fresh project with the seedling harness. Don't ask questions; use the defaults below and report anything unexpected.

- **Project path:** `<ABSOLUTE PATH, e.g. I:\workspace\grabit>`. Its folder name is the project name.
- **One-line description:** `<WHAT THE PROJECT DOES>`
- **Seedling tag:** `<vX.X.X, or "latest">`. For "latest", take the highest `v*` tag from `git ls-remote --tags https://github.com/Andi-Lo/seedling`.

Steps, all run inside the project path:

1. Create the folder if it is missing. If there is no `.git`, run `git init -b master`. Sync installs at the git root, so this comes first.
2. If there is no `package.json`, write one:

   ```json
   {
     "name": "<folder name, lowercased, spaces as hyphens>",
     "version": "0.0.1",
     "description": "<one-line description>",
     "private": true,
     "license": "ISC",
     "author": "<git config user.name>",
     "type": "module",
     "scripts": {}
   }
   ```

   An existing `package.json` keeps its fields.

3. Install the harness for both Hosts: `npx -y github:Andi-Lo/seedling#<tag> sync --pi --claude`. Its report lists every path it wrote or created; relay it in your summary.
4. Copy the `seed:*` scripts from seedling's own `package.json` at the same tag, so they match the installed bundle exactly:

   ```bash
   gh api "repos/Andi-Lo/seedling/contents/package.json?ref=<tag>" -H "Accept: application/vnd.github.raw"
   ```

   Merge every `scripts` entry whose key starts with `seed:` into the project's `scripts`, overwriting same-named keys and leaving the others alone. Copy seedling's `engines.node` too. If `gh` fails, build them from the installed bundle instead: `node .claude/skills/seed/scripts/seed.mjs` prints its command list; add `"seed:<cmd>": "node .claude/skills/seed/scripts/seed.mjs <cmd>"` for each command except `hook`, `check-ticket`, `check-bundle` and `rules`, which only the hooks and the gate call.

   Then add the harness update command, pinned to the same tag and host flags as step 3:

   ```json
   "seed:sync": "npx -y github:Andi-Lo/seedling#<tag> sync --pi --claude"
   ```

   To upgrade later, bump the tag in this script and run `npm run seed:sync`.

5. Add the base files, unless they already exist:
   - `.nvmrc` holding the major version from `engines.node`.
   - `.gitignore`: `node_modules/`, `/dist/`, `/build/`, `/coverage/`, `/.env`, `.env*.local`, `*.tsbuildinfo`, npm/yarn logs, `.DS_Store`, `Thumbs.db`, `.vscode/*` with `!.vscode/extensions.json`, `.idea/`, `.tmp/`.
   - `.gitattributes`: `* text=auto eol=lf` (CRLF breaks the `.seed/` frontmatter parser), plus `binary` for common image, video and font extensions.
   - `.editorconfig`: utf-8, LF, 2-space indent, final newline, trim trailing whitespace except in `*.md`.
   - `CLAUDE.md`: project name, the one-line description, and a note that seedling's instructions live in `.claude/rules/seedling.md`.
   - `README.md`: name, description, Node version, and a pointer to `/seed grill` and `npm run seed:ui`.
6. Verify the tracker:
   - `npm run seed:validate`, `node .claude/skills/seed/scripts/seed.mjs validate-memory` and `node .claude/skills/seed/scripts/seed.mjs check-bundle` all exit 0.
   - Smoke test: `npm run seed:draft -- "Smoke test"`; create `.seed/issues/smoke-test/spec.md` holding `# Smoke test`; `npm run seed:new-issue -- smoke-test "Smoke ticket"`; `npm run seed:validate`; `npm run seed:index` lists both Issues. Then delete `.seed/issues/drafts/` and `.seed/issues/smoke-test/` and re-run `npm run seed:index`.
7. Commit everything as `Bootstrap <project> with seedling <tag>`. `seed:start` and `seed:close` need a commit to build on.

Leave the `.seed/config.json` gate steps empty: there is no stack, lint or test runner yet. Add them once the first spec picks a stack.

When done, report what was created, and tell me to open a new Claude Code session in the project and run `/seed grill` (or `/seed explore` if the domain is still fuzzy) to write the first spec.
