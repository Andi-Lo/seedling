# The phase-boundary tree

A **phase** is a chunk of work inside a session: the grilling, the implementation, the QA. A phase ends when you judge _"ok, we're done with that"_.

The **phase boundary** is the gap between two phases, and the only place to decide how work continues. Mid-phase, continue or split the remaining work into subagents; compacting mid-phase loses the thread.

## The tree

Work top to bottom at the boundary; the first **yes** wins. Each question takes judgement, and the same boundary can go two ways on two days.

**1. Can you continue in this session?** Yes when the next phase needs this phase as a **primary source**, or when enough [smart zone](https://www.aihero.dev/ai-coding-dictionary/smart-zone) remains (~150k tokens) for the next phase to fit. Grilling → implementation is the standard yes: the implementation wants the reasoning verbatim, not a summary. Continuing costs and loses nothing, so rule it out first.

**2. Is the context irrelevant to what comes next?** If everything in the session (the exploration, the decisions, the dead ends) is disposable, **`/clear`**. It is the cheapest move: it takes no time, hands back the whole window, and leaves the old session resumable. Clearing a _relevant_ context loses the **why** behind what you built, and reading the diff never brings it back.

**3. Do you need to hand off?** Run `/seed handoff` only when you are:

- swapping to a **new harness** (Claude → Codex),
- moving to a **new directory** or repo,
- sending the work to a **colleague**,
- or forking a side task you found **mid-phase** without derailing the current one.

That list is complete. A handoff buys **portability**, a file that travels; when nothing travels, skip it.

**4. Can the task run AFK?** When it is scoped tightly enough to run unsteered while you are away from the keyboard, send it to a **subagent** and leave this session untouched. Automated review is the standard case: the agent reads the diff and reports.

**5. Otherwise, `/compact`.** Relevant context, same harness, same directory, and you need to stay in the loop: the tree lands here often. Pass an instruction (`/compact we're going to QA this area`) so the summary keeps what the next phase needs.

`/compact` is the **default, not the first reach**: each question above it is cheaper or more precise. Starting here yields a fresh session confidently wrong about a decision the summary flattened.

## Primary and secondary sources

Every move except **Continue** replaces a **primary source**, the session as it happened, with a **secondary source**, a summary of it:

| Source                                  | Information | Noise | Room to move |
| --------------------------------------- | ----------- | ----- | ------------ |
| Primary (Continue)                      | Full        | Lots  | Little       |
| Secondary (`/compact`, `/seed handoff`) | Lossy       | Less  | Lots         |

Pay the lossiness only when staying costs more than it saves.
