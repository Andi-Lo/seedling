# Quality gate hooks

Formatting, linting and the quality gate are enforced inside Claude Code by hooks, not by a git pre-commit hook or CI. `seed close` runs the same gate before it commits, so the gate also holds where no hook runs.

## The dispatcher

`.claude/settings.json` carries one entry per event — `SessionStart`, `SubagentStart`, `PreToolUse`, `PostToolUse`, `Stop` — each running `node "${CLAUDE_PROJECT_DIR:-.}/.claude/skills/seed/scripts/seed.mjs" hook <Event>`, with no tool matchers. The variable fixes which bundle loads, so a `cd` can't move it and another repository's code never runs. The loaded dispatcher then takes the git root of the payload's `cwd`: a worktree of the same repository hands off to that worktree's own bundle, which matters because `$CLAUDE_PROJECT_DIR` can name the main checkout from a worktree session. Any other directory, another repository's or none, runs the project's own hooks against the project, so no guard is skipped. That block never changes between releases. The dispatcher (`hooks/dispatch.mjs` in the bundle) reads the payload from stdin, finds the repository from the payload's `cwd`, runs every hook registered for the event whose tool pattern matches `tool_name`, and writes one combined decision: any deny or block wins, and text fields concatenate. A hook that throws contributes nothing, so one broken hook never blocks the others.

The registry is `hooks/registry.mjs`. Each hook's decision logic is a pure function beside it, unit-tested; `hooks/dispatch.integration.test.mjs` pipes recorded payloads through `seed.mjs hook` and checks that a repeated event gives the same decision and side effects. The hooks are dependency-free Node: none needs `jq` or a shell (see `docs/adr/0002-portable-dependency-free-hook-scripts.md`), and every path match normalises `\\` to `/` first.

| Event                           | Tools                                | Hook                                                                                                                                                                                                                                                                                                                                 |
| ------------------------------- | ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `SessionStart`, `SubagentStart` | —                                    | Session-start check: the `.nvmrc` Node version and, in a project that declares Prettier, whether dependencies resolve (see "Environment readiness").                                                                                                                                                                                 |
| `SessionStart`                  | —                                    | Lesson catalog: injects one line per live lesson as `additionalContext`, from every start source (see [memory.md](memory.md)).                                                                                                                                                                                                       |
| `SessionStart`                  | —                                    | Lesson rearm: after a `compact` or `clear`, re-arms the Path triggers so they fire again (see [memory.md](memory.md)).                                                                                                                                                                                                               |
| `PreToolUse`                    | `Read`, `Write`, `Edit`, `MultiEdit` | Lesson recall: hands the agent the full lesson whose Path trigger matches the file, once per agent (see [memory.md](memory.md)).                                                                                                                                                                                                     |
| `PreToolUse`                    | `Write`, `Edit`, `MultiEdit`         | `.env` edit block: denies writing any `.env` path, root or nested.                                                                                                                                                                                                                                                                   |
| `PreToolUse`                    | `Write`                              | Ticket-creation guard: denies creating a new file under `.seed/issues/<feature>/issues/`; `seed.mjs new-issue` creates Issues.                                                                                                                                                                                                       |
| `PreToolUse`                    | `Bash`                               | Unbounded-find guard: denies a `find` with no scoped path or no `-maxdepth`/`-prune`, which can outlive Bash's timeout on Windows.                                                                                                                                                                                                   |
| `PreToolUse`                    | `Bash`                               | Noise trim: rewrites an unpiped `npm test`/`build`, `vitest`, `jest` or `tsc` to end in `2>&1 \| tail -n 150`.                                                                                                                                                                                                                       |
| `PreToolUse`                    | `Bash`                               | New-issue context: for `seed.mjs new-issue` call, run directly or through a package script, quotes the tracker doc's own bullet back as `additionalContext`.                                                                                                                                                                         |
| `PostToolUse`                   | `Write`, `Edit`, `MultiEdit`         | Format hook: formats the file with the project's own Prettier (respecting `.prettierignore`) and fixes `.ts`/`.mjs`/`.js` with its own ESLint. A project without them gets neither. Regenerates `INDEX.md` after a ticket edit.                                                                                                      |
| `PostToolUse`                   | `Write`, `Edit`, `MultiEdit`         | Comment-ratio gate: blocks a `.mjs`/`.js` comment run of at least `minRunLines` lines that is `ratio` times the code under it. The first run in a file and every path in `exemptFiles` are exempt; `SEED_SKIP_COMMENT_GATE=1` skips it for a session. The scanner reads line by line, so a `//` inside a string counts as a comment. |
| `PostToolUse`                   | `Write`, `Edit`, `MultiEdit`         | Ticket Status check: when this edit's new text sets `Status: done` or `resolved` on a ticket, runs `seed.mjs check-ticket` and blocks on an unchecked criterion or a missing `## Built` section.                                                                                                                                     |
| `PostToolUse`                   | `Bash`                               | `INDEX.md` regeneration after `git merge`, `pull` or `rebase`.                                                                                                                                                                                                                                                                       |
| `Stop`                          | —                                    | The gate (below).                                                                                                                                                                                                                                                                                                                    |
| `Stop`                          | —                                    | Open-ticket reminder: a `systemMessage`, never a block, while the ticket this session claimed is still open.                                                                                                                                                                                                                         |

## `Stop`

The gate runs seedling's built-in checks, then the consumer's steps from `gate.steps` in **Consumer config** (`.seed/config.json`), in order, stopping at the first failure. `builtInSteps()` in `.claude/skills/seed/scripts/gate/run-gate.mjs` lists the built-in checks; `.seed/config.json` holds seedling's own steps.

A step is `{ "name", "command", "skipIfUnchanged"?, "on"? }`. On a failure the hook returns `{"decision": "block", "reason": "<that step's own output>"}`, carrying only the failing step's output. This is the enforcement: `.claude/rules/seedling.md` alone is guidance an agent could ignore.

The one exception: a subagent can work inside its parent session's worktree, so its half-finished work can fail the parent's gate. When `.seed/.local/sessions.json` holds a **live foreign claim** — another session's binding with no `closedAt` — the failure is reported once as a `systemMessage` naming that ticket instead of blocking.

A step's `on` list names the moments it runs at: `"stop"` for this hook, `"close"` for `seed.mjs close`. A step without `on` runs at both, as do the built-in checks. Give a slow step `"on": ["close"]` and it runs once per ticket, not at the end of every turn. An `on` that is not a non-empty list of `"stop"` and `"close"` fails the gate as a consumer config error that names the step.

A step with `skipIfUnchanged: true` is skipped when the tree matches the last time it passed in this worktree: the signature is `HEAD` plus a hash of `git status --porcelain --untracked-files=all`, cached in `.seed/.local/gate-cache.json`. Any commit, stage or edit invalidates it, and a git error always re-runs the step.

Seedling's own config splits its tests into two tiers by file name (`ARCHITECTURE.md`, Test tiers). `test:scripts:fast` has no `on`, so the Stop hook and `seed.mjs close` both run it. `test:scripts:integration` carries `"on": ["close"]`: the slower `*.integration.test.mjs` files run once per ticket at close. An edit turn costs lint plus the fast tier, and a close runs both tiers and refuses when either fails. Every step shares one timeout, `DEFAULT_STEP_TIMEOUT_MS` (150 s) in `gate/steps/executor.mjs`, sized for the slowest step.

`npm run test:scripts` runs both tiers: the `*.test.mjs` files under `bin/`, `scripts/lib` and the bundle's `scripts/`. `npm run test:scripts:consumer` runs the installed package's own suite instead; it is not a gate step, since an installed version cannot change between turns.

## Environment readiness

`npm run setup` (`scripts/setup.mjs`) is the single entry point for getting a checkout ready: it checks `process.version` against `.nvmrc`, printing platform-specific upgrade guidance (`nvm`/`nvm-windows`) and exiting non-zero if it's too old, then runs `npm install`.

The session-start hook runs this same check (Node version plus an actual dependency-resolution probe) on every `SessionStart`, before Claude's first edit — the goal being that a checkout that isn't ready gets pointed at `npm run setup` while context is cheap, instead of later in the turn: the `Stop` gate hard-blocking with a raw `npm`/package-manager error at the point Claude has the least context left to interpret it.

It runs the identical check on every `SubagentStart` too, for the same reason at a different boundary: a long session can spawn subagent after subagent, and none of those spawns is a `SessionStart` — without this second hook, no spawn would be checked.

### Worktrees that inherit their parent's `node_modules`

Every implementation session runs in a worktree, and `EnterWorktree` creates it inside the main checkout (`.claude/worktrees/<slug>/`). A fresh worktree has no `node_modules` of its own, so Node's upward resolution walks past it and lands on the main checkout's — and the dependency probe passes. That is often correct: in a single-package repo whose `package-lock.json` is byte-identical to the owning checkout's, the inherited tree is exactly the right one, and installing a second copy per worktree would cost minutes and disk for nothing. It is wrong in two cases, which `planSessionStart` (`hooks/session/session-start.mjs` in the bundle) tells apart by comparing where `prettier` actually resolved (`probeDependencyOwner`) with the hook's own repo root:

- **The repo declares npm `workspaces`.** The hoisted workspace links in the owning checkout's `node_modules` are absolute paths into _that_ checkout's `packages/`, so a worktree that inherits them silently edits one copy of a package while importing another.
- **The branch's `package-lock.json` differs from the owner's.** A newly declared dependency fails with `MODULE_NOT_FOUND`; a bumped one runs at the parent's version.

On either detection both hooks run `npm install` in the worktree itself rather than only warning — an advisory nobody acts on leaves the wrong tree in place, silently — after announcing the worktree and the `node_modules` it resolved to (on stderr, which only `claude --debug` surfaces from a hook that exits 0 — the final `systemMessage` repeats the worktree and the inherited path either way). `installDependencies` (`hooks/session/install-dependencies.mjs`) serialises the install behind an exclusive lock at `<worktree>/node_modules/.seed-install.lock` (holding the installing pid, so a lock left by a killed session is reclaimed rather than honoured forever), because a session may spawn subagents concurrently and each spawn's `SubagentStart` would otherwise start its own install against the same tree. A spawn that can't take the lock doesn't wait: it emits the `npm run setup` advisory and returns. So does a failed install, or one attempted on a stale Node version — neither hook ever blocks a session or a spawn. Both events carry a `timeout` of 600 seconds in `.claude/settings.json` for this reason; Claude Code's default of 60 would kill the install partway. Once the install succeeds the worktree has its own tree, the resolution no longer crosses checkouts, and the check goes quiet on its own — in a long Batch the steady state is silence, not one line per subagent.

## Keeping `.seed/.local/INDEX.md` current

`INDEX.md` is generated from the ticket files and lives in `.seed/.local/`, which ignores itself, so a merge never touches it and it would sit stale until the next claim or ticket edit. The post-merge hook regenerates it as soon as it sees a `git merge`, `pull` or `rebase`.

## Reaping merged branches and worktrees

`npm run reap` (`scripts/reap.mjs`) removes local branches and worktrees whose commits are already ancestors of the default branch — safe by construction, since nothing merged can carry unmerged work. It determines the default branch from `origin/HEAD` (falling back to a local `main`/`master`, or `--default-branch=<name>` to override), and refuses to touch: the branch currently checked out, the default branch itself, anything not an ancestor of it, and any branch named in `PROTECTED_BRANCHES` in `scripts/lib/reap.mjs` (`template`, this repo's own release branch — see `scripts/release-template-branch.mjs`). Both the worktree removal and the branch delete go through git's own non-force commands (`git worktree remove` without `--force`, `git branch -d` not `-D`), so git's own safety checks are a second line of defence behind the ancestry check `reap.mjs` does itself. `--dry-run` prints the plan without removing anything.

## Manually verifying a hook

Pipe a payload in the shape the event would carry and read the JSON on stdout:

```bash
node -e "process.stdout.write(JSON.stringify({tool_name:'Edit',tool_input:{file_path:'.env'}}))" | node .claude/skills/seed/scripts/seed.mjs hook PreToolUse
node -e "process.stdout.write(JSON.stringify({tool_name:'Bash',tool_input:{command:'npm test'}}))" | node .claude/skills/seed/scripts/seed.mjs hook PreToolUse
echo '{}' | node .claude/skills/seed/scripts/seed.mjs hook Stop
```

Follow up with a real tool call against a disposable path: the pipe proves the hook's logic, the real call proves Claude Code invokes the block.

## Reconfiguring

Settings live in `.seed/config.json`, and every key it omits takes the bundle's default:

- `gate.steps` — the consumer's gate steps, run after the built-in checks. Each step may carry `on`, a list of `"stop"` and `"close"`, to run at only those moments. Split a slow test suite into a fast step without `on` and a slow step with `"on": ["close"]`: each turn pays only for the fast step, and the close runs both.
- `commentRatio` — `minRunLines` (default 6), `ratio` (default 3), `exemptFiles` (repo-relative paths).
- `setup.steps` — steps `npm run setup` runs after `npm install`, each `{ "label", "command", "args", "cwd" }`.
- `structure` — the structural check's `defaultLimit` (default 7), `folderLimits`, and `exempt` globs, each with a `reason`.
- `docs.architecture` — the architecture document's path. Agents read it, as `.claude/skills/seed/docs/architecture-document.md` describes; the gate does not.

The hook block in `.claude/settings.json` is not a configuration surface: it is identical in every project, and a release changes what the dispatcher runs, never the block.

## Caveats

- Hooks run only inside Claude Code. From a plain terminal, run `npm run format` and `npm run lint` yourself; `seed close` still runs the gate.
- Every gate step re-runs at each turn end unless it sets `skipIfUnchanged` or an `on` without `"stop"`.
- `settings.local.json` (gitignored, personal permissions) is separate from `settings.json`.
