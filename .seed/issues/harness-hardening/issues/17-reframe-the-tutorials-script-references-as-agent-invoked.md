---
Title: Reframe the tutorial's script references as agent-invoked
Status: done
Blocked by: none
---

## What to build

`docs/WORKFLOW.md` addressed the reader as the person typing the seed commands — bash blocks with `npm run seed:start`, `npm run seed:close`, and friends, plus a "run the gates yourself" instruction. That's the wrong actor twice over: the pipeline is AI-invoked end to end, and the gates are enforced by the harness hooks, not by anyone remembering to run them. What each script does as a command is already the README scripts table's job.

Strip the invocation blocks and the npm-run phrasing, reframing each script as a pipeline actor the agent runs — keeping the diagrams and the behavioural descriptions (what seed:close does in order, what seed:start refuses), because that is the insight the scripts contribute to the pipeline. Add a framing note up top saying so, and point the gates at docs/agents/quality-gate-hooks.md instead of a command line.

## Acceptance criteria

- [x] No `npm run` invocation blocks or phrasing remain in the tutorial; scripts are referenced by name as agent-invoked steps
- [x] The seed:close flow diagram and the behavioural descriptions of both ritual scripts are kept
- [x] A framing note states the pipeline is AI-invoked and defers command reference to the README
- [x] The quality gates are described as hook-enforced, not as commands to run
- [x] npm run format and npm run lint pass
