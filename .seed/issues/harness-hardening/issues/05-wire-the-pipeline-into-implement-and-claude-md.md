---
Title: Wire the pipeline into implement and CLAUDE.md
Status: ready-for-agent
Blocked by: 03, 04
---

## What to build

The commands from ticket 04 exist but nothing invokes them, and nothing anywhere describes the pipeline they belong to. The harness documents its data model (what a ticket is, what statuses mean) and its gates (what blocks a turn), but never its **rituals** — how work is started, finished, and committed here. That silence is why a fresh session reconstructs conventions by archaeology.

After this ticket, a fresh session invoked with a ticket path opens by claiming that ticket and closes by running the close command, and an agent can tell where it is in the pipeline without being told.

Two changes:

**The implementation Skill.** Its first step becomes claiming the ticket — it already receives the ticket path, since it is always invoked with one, so nothing new needs discovering. Its ending, currently a single vague line about committing, becomes the close command. This is the step specified in the earlier ticket-closure work and never shipped, because at the time the file lived in another repo; it lives here now.

Also close the loop between phases while in here: each phase Skill should end by naming the next one. The phase Skills are currently islands, so the sequence exists only in the user's head — which is why every new session begins by asking where it is.

**Terminal states.** No phase except implementation currently defines what it leaves behind, which is why a planning session can end holding the only copy of its own output — unable to be cleared, compacted, or handed off. Document one line per phase: grilling leaves committed domain-model changes, ticket-breakdown leaves a committed spec and tickets, implementation leaves a closed ticket. The binding rule is that **planning artifacts land on the default branch before implementation starts** — a tracker that lives on a feature branch isn't a tracker, and a frontier only means one thing if every implementer reads the same canonical set. Sessions may start wherever is convenient; the landing is the explicit step.

**The always-loaded instructions.** A short section naming the pipeline phases and the two commands. It goes there rather than into a Skill deliberately: Skills are invoked, instructions are loaded, and knowledge an agent needs _before_ deciding anything cannot sit behind an invocation. Keep it to a few lines that name phases and commands — the detail already lives in the tracker documentation, and a second description of it is what this feature exists to eliminate. `spec.md` records why a dedicated guide Skill was rejected.

Blocked by 03 as well as 04: both this ticket and 03 edit the implementation Skill, and letting them run concurrently is precisely how the earlier close-out requirement was lost.

## Acceptance criteria

- [ ] The implementation Skill's first step claims the ticket it was invoked with
- [ ] The implementation Skill's close-out step runs the close command, replacing the current vague commit instruction
- [ ] Each phase Skill ends by naming the phase that follows it
- [ ] The always-loaded instructions name the pipeline phases and the two ritual commands, without restating the tracker layout
- [ ] A fresh session given only a ticket path claims it on start and closes it on finish, without re-deriving conventions from git history
- [ ] Each phase's terminal state is documented — what it leaves behind, and that planning artifacts land on the default branch before implementation starts
- [ ] The contract test from ticket 03 still passes against the edited Skills
- [ ] `npm run format` and `npm run lint` pass
