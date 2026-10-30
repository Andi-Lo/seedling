---
State: effort
---

## Problem Statement

Seedling runs on Claude Code and, by way of the same Skill, instruction files and hook block, on GitHub Copilot. The maintainer wants to choose the model and the subscription per session: a Codex subscription next, other providers after it. Claude Code ties the workflow to one vendor's login.

The pi coding agent logs in to many providers and leaves the model choice to the user, so pi can be the host that makes the model and subscription agnostic. Today seedling cannot run there. Pi reads Agent Skills and `AGENTS.md`, but it has its own skill folder, its own invocation (`/skill:seed`), no subagents, and in-process TypeScript extensions in place of JSON hooks. The hard-coded `.claude/skills/seed/…` paths in the bundle's references, docs, and generated rules point at a folder a pi-only project does not have. The claim a session holds on a ticket is keyed on `CLAUDE_CODE_SESSION_ID`, which pi does not set, so two pi sessions would share one claim under the fallback `'local'`.

## Solution

`sync` takes a host flag, `--claude` or `--pi`, and writes that host's files into that host's folder. With no flag it behaves as `--claude`, so every v5 consumer keeps working with the command they have. `--pi` writes a copy of the **Seed bundle** under `.pi/` with the path prefix rewritten to match, a **Host shim** that connects pi's events to the existing hook dispatcher, and seedling's short always-on rules in a seedling-owned append file for pi's system prompt. `--claude --pi` writes both. The tracker data under `.seed/` is shared between hosts.

The **Host shim** is the only code that knows pi. It turns each pi event into the Claude-shaped payload the dispatcher already reads, runs `seed.mjs hook <Event>`, and turns the answer back into pi's own result. The dispatcher, the tracker, and the `seed.mjs` commands stay as they are. The shim registers `/seed` as an alias for the pi skill and tells the tracker which session it is by setting `SEED_SESSION_ID`, a host-neutral override of the session id.

Where a host has hooks, they run. Where it does not, the rules text and the scripts enforce, and no hook check is copied into `seed.mjs start` or `seed.mjs close`. Where a host has no subagents, the references tell the agent to do the work inline in sequence.

## User Stories

### Syncing a host

1. As a consumer, I want `sync` with no flag to behave as `--claude`, so that my existing command and my committed files stay the same.
2. As a consumer, I want `sync --pi` to write seedling's pi files into `.pi/`, so that pi runs the workflow.
3. As a consumer, I want `sync --claude --pi` to write both hosts' files, so that I can switch between Claude Code and pi in one repository.
4. As a consumer using only pi, I want `sync --pi` to write nothing under `.claude/`, so that my repository carries only the host I use.
5. As a consumer, I want `sync --pi` to leave my own files in `.pi/` alone, so that my pi settings and extensions survive an update.
6. As a consumer, I want `sync --pi` to never write `AGENTS.md` or `CLAUDE.md`, so that my instruction files stay mine.
7. As a consumer, I want re-running `sync --pi` with the same tag to change nothing, so that re-running it is always safe.
8. As a consumer, I want `sync` to report which host's files it wrote, so that I can review the update as one diff.
9. As a consumer, I want a `--pi` update to replace the `.pi/` copy of the bundle wholesale, so that no update leaves a conflict.
10. As a consumer, I want `sync` to refuse an unknown flag with a message naming the valid ones, so that a typo does not silently write the wrong host.

### The pi copy of the bundle

11. As a pi user, I want the `.pi/` copy of the bundle to reference `.pi/skills/seed/…` paths, so that every command in it points at a folder that exists.
12. As a pi user, I want the `.pi/` copy to contain no `.claude/` string, so that no instruction sends the agent to a missing folder.
13. As a pi user, I want `VERSION` in the `.pi/` copy, so that I can see which tag my pi files run.
14. As a pi user, I want the `.pi/` copy to leave out seedling's test files, as the `.claude/` copy does, so that the repository carries only what runs.
15. As the maintainer, I want the path rewrite to be one substitution at the copy boundary, so that the source tree stays the single bundle and no mirror of it exists.

### Running the workflow in pi

16. As a pi user, I want `/seed <command>` to run the workflow, so that I type what the references say.
17. As a pi user, I want `/skill:seed <command>` to keep working, so that pi's own spelling is not broken.
18. As a pi user, I want seedling's always-on rules (the `/seed` pointer, tracker location, findings rule, writing rules) in pi's system prompt, so that an agent mid-ticket knows where a finding belongs.
19. As a pi user, I want those rules generated from the same short source as the Claude and Copilot files, so that the hosts never disagree.
20. As a pi user, I want `seed.mjs start` and `seed.mjs close` to know my pi session, so that two pi sessions never share one claim.
21. As a pi user, I want the tracker UI and every `seed.mjs` command to behave as under Claude Code, so that my `.seed/` data reads the same from either host.
22. As a pi user, I want the model and the subscription to be whatever I logged in to, so that seedling never decides them.

### Hooks under pi

23. As a pi user, I want a write to a `.env` path denied, as under Claude Code, so that the safety guard holds.
24. As a pi user, I want the ticket-creation guard, the unbounded-find guard, and the Bash noise trim to run, so that I get the same early warnings.
25. As a pi user, I want files formatted and the comment-ratio gate applied after each edit, so that I get the same fix-as-written behaviour.
26. As a pi user, I want the session-start check to run, so that a checkout that is not ready points me at the setup before the first edit.
27. As a pi user, I want the Stop gate to block the end of a turn when a gate step fails, so that the agent fixes it.
28. As a pi user, I want the Stop gate to block at most twice, then let pi settle and print the failing step's output, so that a gate that cannot pass never loops and burns my subscription.
29. As a pi user, I want `seed close` to stay the real gate, so that a missed hook never lands red work.
30. As a pi user, I want a hook that throws to contribute nothing and never stop pi, so that one broken hook never blocks my session.
31. As a pi user, I want hooks that have no pi equivalent, such as `SubagentStart`, skipped without error, so that the shim never fails on a missing event.

### A host without hooks or subagents

32. As a developer on a host without hooks, I want the rules text and the scripts to enforce the workflow, so that I lose early warnings but never a rule.
33. As a developer on a host without hooks, I want no hook check re-implemented in `seed.mjs start` or `seed.mjs close`, so that there is one implementation of each rule.
34. As a developer on a host without subagents, I want `implement`, `review`, `spike`, `research`, and `explore` to say "delegate if the host has subagents, otherwise do the work inline in sequence", so that the workflow runs there.
35. As a developer on a host without subagents, I want `review`'s four axes run as four sequential passes, so that the Batch still gets a four-axis review.
36. As a developer, I want seedling to depend on no third-party pi package, so that no one else's release can break it.

### Session identity

37. As a developer, I want `SEED_SESSION_ID` to win over any host-specific id when it is set, so that a host adapter sets identity in one place.
38. As a developer on Claude Code, I want identity to come from the Claude session as today when `SEED_SESSION_ID` is unset, so that nothing changes for existing consumers.
39. As a pi user, I want the shim to export the pi session id as `SEED_SESSION_ID` into the Bash tool's environment and into every dispatcher call, so that a claim made by `seed.mjs start` and a hook decision name the same session.
40. As a pi user, I want a payload `session_id` to carry the same value, so that the hooks and the CLI agree.

### Maintaining seedling

41. As the maintainer, I want the shim's translation held in pure functions tested with fake pi events, so that CI needs no pi install and no login.
42. As the maintainer, I want a manual smoke run in a real pi session on the release checklist, so that a change in pi's API shows up before a tag.
43. As the maintainer, I want the installer's tests to assert the `.pi/` tree for each flag combination, so that a stray write fails the gate.
44. As the maintainer, I want the domain terms, the ADR 0010 amendment, and the architecture and README wording changed in one ticket, so that the documents change together.
45. As the maintainer, I want ADR 0010's "Port the harness to pi — rejected" corrected in place, so that a reader is not misled about pi.

## Seams

1. **The installer: `sync` with host flags, against a scratch target directory.** One call per flag combination (none, `--claude`, `--pi`, both), asserted on the resulting tree and the returned report: the `.pi/` copy exists with the rewritten prefix and no `.claude/` string, the append file and the shim are present, a `--pi`-only run writes nothing under `.claude/`, and every other file is byte-for-byte unchanged. Chosen because it is the highest point at which installation is observable, and the installer already has this seam; testing the rewrite helper alone would test the mechanism, not the guarantee.
2. **The Host shim's translation, as pure functions.** A fake pi event goes in and the Claude-shaped payload comes out; the dispatcher's answer goes in and the pi result comes out. It covers tool-name mapping, `SEED_SESSION_ID` and the payload `session_id`, a deny becoming a block, a Stop block becoming a continue, the two-block cap, and an event with no equivalent. A second seam is justified because the shim ships into consumers and its only input is pi's event shape, which no other test reaches.

The dispatcher's recorded-payload tests stay as they are; the shim's output is held to the payload shape they already use.

## Placement

- **Area.** The installer, for the flags and the copy, and a new feature folder in the bundle's code directory, beside `hooks/`, named for the host, for the shim source. ARCHITECTURE.md gives each feature its own folder and groups nothing by kind.
- **Interface.** `sync --claude|--pi` for consumers, and the shim's single pi-facing registration. `seed.mjs` stays the one entry point for the dispatcher and the tracker commands.
- **Conventions it follows.** Code grouped by feature with its tests beside it; the bundle is source and artifact at once, with no build step and no mirror ([ADR 0011](../../../docs/adr/0011-the-workflow-ships-as-one-seed-skill-bundle.md)); seedling writes only paths it owns ([ADR 0010](../../../docs/adr/0010-seedling-writes-only-paths-it-owns.md)).

## Implementation Decisions

- **Hosts are flags.** `--claude` is the default when no flag is given, so a v5 consumer's command is unchanged. `--pi` adds the `.pi/` files; the two flags combine. An unknown flag is an error that names the valid ones.
- **The pi copy rewrites the path prefix at the copy boundary.** `sync` substitutes the host's skill-folder prefix as it copies the bundle, so the `.pi/` copy says `.pi/skills/seed/…` everywhere. A test asserts no `.claude/` string remains in a `.pi/` copy. The rewrite does not apply to the `.claude/` copy, and the source tree is unchanged.
- **The Host shim translates; the dispatcher does not learn pi.** The shim turns a pi event into the Claude-shaped payload and the answer back into pi's result, so `seed.mjs hook <Event>` keeps one input shape. A deny on a tool call becomes a pi block with the reason. A Stop block becomes a forced continue from pi's settle hook, capped at two per turn; after the cap the shim prints the failing step's output and lets pi settle. `SubagentStart` has no pi equivalent and is skipped.
- **The shim is committed, not installed.** It lives in the repository like the **Frozen hook block**, so no install or policy can block it; pi loads it once the project is trusted. A pi package that installs from the repository is a possible later channel generated from the same tree.
- **`SEED_SESSION_ID` wins when set.** The session id resolves from it first, then from the Claude session variables, then from a payload `session_id`. The shim exports it into the Bash tool's environment and into every dispatcher call. `seed.mjs start` and `seed.mjs close` run from the agent's Bash tool and never see a hook payload, so the environment is the only channel they share with the shim.
- **A `/seed` alias in pi.** The shim registers `/seed` for the skill so the references stay unchanged. If pi extensions cannot register a command, the fallback is to rewrite `/seed` to `/skill:seed` in the `.pi/` copy at the same copy boundary.
- **Instructions go to a seedling-owned append file.** `--pi` writes seedling's rules, generated from the same short source as the Claude and Copilot files, to the file pi appends to its system prompt. Seedling never writes `AGENTS.md` or `CLAUDE.md`.
- **Hooks run where present; text and scripts enforce otherwise.** No hook check is copied into `seed.mjs start` or `seed.mjs close`. `seed close` keeps running the same gate module the Stop hook calls, which is shared code, not a duplicate.
- **Subagent delegation degrades to inline work.** The references that delegate say so conditionally. Seedling depends on no third-party pi package.
- **One ticket carries the domain and documentation changes.** It adds **Host** (an agent harness that runs the workflow: Claude Code or pi) and **Host shim** to `CONTEXT.md`, corrects ADR 0010 in place (the "Port the harness to pi — rejected" line and the deferred-plugin line), rewords ARCHITECTURE.md's non-goal "Shipping as … agent plugin" and its host mentions, and adds the pi section to the README. No other ticket writes these. Nothing is written to them before the tickets exist.

## Testing Decisions

- **A good test asserts external behaviour.** For the installer, the resulting tree and report; for the shim, the payload built and the result returned. No test inspects how a helper copies a file.
- **Modules tested.** The installer at its existing seam; the shim's translation at the pure-function seam. The dispatcher's tests stay unchanged.
- **Prior art.** The installer's scratch-directory tests; the dispatcher's recorded-payload tests, which pipe a payload through `seed.mjs hook` and check the combined decision.
- **No pi in CI.** Fake pi events replace a pi process; a real pi session would need a login and spend subscription quota. A manual smoke run in a real pi session is a release-checklist item, because pi's API can change.

## Out of Scope

- Codex CLI as a native host. A Codex subscription is reached through pi.
- A pi package installed from the repository, and any registry publishing.
- A promise about which subscriptions pi's `/login` supports. The list is pi's, and was not verified from its documentation.
- A guardrail promise on a host with no hooks beyond the rules text and the scripts.
- Running pi under a work policy that blocks extensions. Pi runs on the maintainer's personal machine only.
- Subagent support in pi, and any dependency on a third-party subagent package.
- A second payload shape in the dispatcher.
- `migrate` changes; a v5 consumer needs no migration to gain `--pi`.

## Further Notes

- Facts about pi that rest on its documentation and were not exercised: extensions are TypeScript modules with in-process events; a `tool_call` handler can block; a settle hook can force another provider request; the session id comes from an API call; project extensions load after trust; the skill folder is `.pi/skills/`. The release smoke run is where these are confirmed. Whether pi extensions can register a command alias, set the Bash tool's environment, and load a plain `.mjs` file in place of TypeScript are the three assumptions most likely to change the shim.
- The draft "Ship seedling as an agent plugin after v5" is promoted into this Feature; the `--pi` flag is its first channel.
- Hook-logic duplication is the standing rule: a hook's check lives in the hook registry once. A host without hooks loses the early warning, not the rule, because the rule is in the text and `seed close` runs the gate.
