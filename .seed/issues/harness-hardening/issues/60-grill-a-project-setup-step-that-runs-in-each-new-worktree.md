---
Title: Grill a project setup step that runs in each new worktree
Status: resolved
Blocked by: none
---

Type: grilling

## Question

How does a consumer declare the setup a fresh worktree needs, and when does seedling run it, so the first Stop gate in a new worktree never fails on missing dependencies?

The evidence comes from easy-crit, whose `ui/` package resolves no `node_modules` from the main checkout. Three of its memory lessons exist only to work around that: `e9ed38b6` (sharpened twice), `6e0f5b8a` and `b868499f`. Without `npm --prefix ui ci`, `npm run typecheck` fails on missing `@angular` modules, and the Stop gate blocks the turn. Agents keep tripping over it, because a lesson cannot make a step happen. Seedling's SessionStart hook already installs root dependencies (`hooks/session/install-dependencies.mjs`, `session-start.mjs`), so part of the mechanism exists.

Decide:

- **Declaration.** A `.seed/config.json` key such as `"worktreeSetup": ["npm --prefix ui ci"]`, read through `scripts/gate/config.mjs`; or a convention the hook finds on its own, such as every `package.json` with a lockfile.
- **Trigger.** SessionStart in a linked worktree, the moment a session enters a worktree, or the first gate run that finds a step's output missing.
- **Already done.** How the hook knows the setup ran without re-running it every session: a marker under `.seed/.local/`, a declared path that must exist (`ui/node_modules`), or a lockfile hash.
- **Failure and time.** A timeout, what the agent sees when a step fails, and staying silent when nothing runs.
- **Scope.** Whether the main checkout runs the steps too, and whether the same mechanism replaces the root-dependency install.
- **Retiring the lessons.** What a consumer does with lessons the step makes obsolete: tombstone them once they sync the release.

## Answer

Seedling ships no setup mechanism. A project that needs setup in a new worktree adds its own SessionStart hook, and a SubagentStart one when subagents need it, as "Adding your own checks and hooks" in `quality-gate-hooks.md` describes. A second project with the same need is the evidence to reopen this as a new Issue.

easy-crit is the only consumer with a nested lockfile, and it already solved the problem: `scripts/bootstrap-ui.mjs` runs as its own SessionStart hook and as a `ui-deps` gate step. It copies the main checkout's `ui/node_modules` when both lockfiles and the installed tree agree, else runs `npm ci`, and records the lockfile hash in a marker. A built-in mechanism would add the declaration and a lock, and the declaration saves one `settings.json` entry.

Lessons:

- easy-crit's `e9ed38b6` (run `npm --prefix ui ci` in a new worktree) is obsolete under its bootstrap hook and gets tombstoned in easy-crit.
- `6e0f5b8a` and `b868499f` cover moving a session into a new worktree, not its dependencies; they stay.

The grill found `setup.steps` and `npm run setup` dead in v5, with the SessionStart advisory naming a script no consumer has. #62 removes them.
