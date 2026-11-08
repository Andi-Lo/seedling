# Recall without bloat — how agents come to know their memory

Research date: 2026-11-08. The question: how do local, file-based agent memories get recalled, and
how does an agent learn what memory holds without loading all of it up front? The second half
measures seedling's memory against the answer and sorts it into what to leave behind, what to
build upon, and what to add.

`research/02-memory-mechanics.md` covers the Claude API memory tool, Letta and mem0 as of spring
2026, and `research/07-read-path-and-bloat.md` covers the digest's first design. This file covers
the wider field and what changed since. Every claim cites its primary source; "unverified" marks
what no primary source confirmed.

## 1. The answer in brief

Every system splits memory into a small part the agent always sees and a large part it fetches.
The always-seen part is a **catalog**: an index file, a list of names and descriptions, a file
tree. Bodies arrive by one of four routes:

1. **On demand.** The agent reads a file or calls a search tool after the catalog tells it to.
2. **On trigger.** The harness loads a memory when the agent touches a matching path or an event fires.
3. **After validation.** The agent checks the memory's citations against the code before trusting it.
4. **By score.** A retriever ranks memories by usage, votes, recency or relevance and injects the top few.

Five independent products converged on route 1 with a capped index (§2.1). Route 2 is the common
way to load knowledge tied to files (§2.2). Only four systems measure whether a memory helped, and
the 2026 benchmarks say memory pays off only when it is verified and targeted (§3).

## 2. How each system recalls

### 2.1 Capped index plus files read on demand

| System                      | Always in context                                                          | Fetched on demand                                    | Source                                                                                                                              |
| --------------------------- | -------------------------------------------------------------------------- | ---------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| Claude Code auto memory     | First 200 lines or 25KB of `MEMORY.md`, one line per memory                | Topic files, read "on demand" with file tools        | https://code.claude.com/docs/en/memory                                                                                              |
| Agent Skills                | `name` + `description`, truncated at 1,536 chars in the listing            | `SKILL.md` body on trigger; linked files when needed | https://code.claude.com/docs/en/skills, https://www.anthropic.com/engineering/equipping-agents-for-the-real-world-with-agent-skills |
| Codex Memories              | `memory_summary.md`, truncated at 2,500 tokens                             | `MEMORY.md` registry, searched in "4-6 search steps" | https://github.com/openai/codex/blob/main/codex-rs/ext/memories/templates/memories/read_path.md                                     |
| Gemini CLI (since May 2026) | Private per-project `MEMORY.md`, injected as an index                      | Sibling `*.md` files, read "ON DEMAND"               | https://github.com/google-gemini/gemini-cli/pull/26941, `packages/core/src/agents/skill-extraction-agent.ts`                        |
| Letta Context Repositories  | File tree plus each file's frontmatter description; pinned `system/` files | File bodies                                          | https://www.letta.com/blog/context-repositories/                                                                                    |
| Anthropic memory tool       | Nothing; the first move is `view /memories`, a directory listing           | Files the listing makes look relevant                | https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool                                                           |

Each index has a hard ceiling, enforced. Claude Code measures `MEMORY.md` after each write,
reminds Claude to "merge or drop stale entries" near the limit, and errors over it, because
overflow "is dropped on the next load" (memory docs above). Gemini's extraction agent must add a
one-line pointer to `MEMORY.md` for every new sibling file, since only the index is auto-loaded.
The index line is the whole recall surface: a memory with a poor line is never opened.

### 2.2 Loading on a path or event trigger

- **Claude Code rules.** A `.claude/rules/` file with `paths:` frontmatter "loads when Claude uses
  the Read, Write, or Edit tool on a matching file", including `cat`/`head` through Bash. A nested
  `CLAUDE.md` loads once Claude touches a file in its directory. Skills take `paths` too
  (memory and skills docs above).
- **Claude Code hooks.** `SessionStart`, `SubagentStart`, `UserPromptSubmit`, `PreToolUse` and
  `PostToolUse` can return `additionalContext`, injected as a system reminder. Each string is
  capped at **10,000 characters**; overflow is saved to a file and replaced by a path plus a
  2,000-character preview, and Claude is not told to read the rest
  (https://code.claude.com/docs/en/hooks). The memory docs recommend hooks for anything that "must
  run at a specific point".
- **Others with the same shape.** Cursor's "Apply to Specific Files" rules (https://cursor.com/docs/context/rules),
  Devin Local's `trigger: glob` (https://docs.devin.ai/desktop/cascade/memories), Cline's `paths`
  rules (https://docs.cline.bot/customization/cline-rules), and Gemini CLI's just-in-time
  `GEMINI.md` scan of a touched file's ancestors (https://github.com/google-gemini/gemini-cli/blob/main/docs/cli/gemini-md.md).

A trigger costs nothing until it fires and never depends on the model choosing to look. Its
failure mode is a missed recall for knowledge with no path, or before the first matching file is
touched.

### 2.3 Validation before use

GitHub Copilot Memory stores each memory as a subject, a fact, a reason and **citations to code
locations**. Before using a repository fact, Copilot "checks the fact's citations against the
current branch"; it upvotes a memory it validates and downvotes one "found to be wrong or
outdated" (https://docs.github.com/en/copilot/concepts/agents/copilot-memory). Codex's read-path
prompt tells the model to weigh drift risk against verification cost and to say when an answer is
memory-derived (read_path.md above).

### 2.4 Scoring and retention

- **Copilot.** Upvoted memories are "more likely to be sent". Expiry defaults to 90 days and
  "resets when Copilot upvotes it"; "Simply retrieving a memory does not reset this period".
  Memories downvoted past a threshold stop being used (docs above). Expiry was 28 days at the
  January 2026 preview (https://github.blog/ai-and-ml/github-copilot/building-an-agentic-memory-system-for-github-copilot/).
- **Codex.** The model must append a citation block naming the memory files it used, which the
  `codex-memories-read` crate turns into read-usage telemetry. Consolidation ranks memories by
  "`usage_count` first, then by the most recent `last_usage` / `generated_at`" and excludes those
  whose `last_usage` falls outside `max_unused_days`
  (https://github.com/openai/codex/blob/main/codex-rs/memories/README.md).
- **ACE** (ICLR 2026). Each playbook bullet carries an id and counters for how often it was marked
  helpful or harmful; the Generator flags bullets as useful or misleading, and a Curator merges
  small deltas with non-LLM logic. Rewriting the whole playbook at once caused "context collapse":
  18,282 tokens shrank to 122 and accuracy fell below the no-context baseline
  (https://arxiv.org/html/2510.04618v3).
- **Generative Agents** (2023). Retrieval score = recency + importance + relevance, each
  normalised (https://arxiv.org/html/2304.03442v2).

### 2.5 Invalidate, don't delete

Zep/Graphiti stores facts as graph edges with validity intervals. A contradicted fact is marked
invalid, not deleted, so history survives. Recall runs search, then reranking, then a constructor
that renders a compact context string (https://arxiv.org/html/2501.13956).

### 2.6 Brute force and plain search

Cline's Memory Bank tells the agent "I MUST read ALL memory bank files at the start of EVERY task"
(https://docs.cline.bot/prompting/cline-memory-bank). The MCP memory reference server's
`search_nodes` is a case-insensitive substring match with no ranking
(https://github.com/modelcontextprotocol/servers/blob/main/src/memory/index.ts). Neither measures
usefulness or staleness.

### 2.7 Who writes, and when

Writing splits into **hot path** (the agent writes mid-task: Claude Code auto memory, Copilot's
`store_memory`) and **background** (a later pass mines sessions: Codex's two-phase extraction and
consolidation, Copilot Dreaming, Gemini's Auto Memory agent). LangMem names the trade-off: the hot
path adds latency, the background pass has delayed but better recall
(https://langchain-ai.github.io/langmem/concepts/conceptual_guide/). The background passes differ
on review: Gemini writes patches to an inbox where "Nothing is applied automatically" and defaults
to "no-op"; Copilot Dreaming changes memories "without approval for each change"
(https://docs.github.com/en/copilot/concepts/prompting-and-context/copilot-dreaming).

## 3. Does memory help?

- **Copilot, A/B test.** Coding-agent PR merge rate 90% with memory against 83% without; seeded
  memories with false citations were caught and corrected (engineering blog above).
- **VibeMemBench** (Sep 2026). Eleven of twelve pairings of a coding agent with an existing memory
  system failed to beat the matched memory-off baseline. Injecting _verified_ experience directly
  raised resolution on four of five solvers by 1.1–4.5 points (https://arxiv.org/abs/2609.23570).
- **STALE** (May 2026). When newer evidence makes a memory obsolete without contradicting it, the
  best model acted correctly 55.2% of the time (https://arxiv.org/abs/2605.06527).
- **MemOp** (Jun 2026) ties a memory's worth to "validated downstream impact"
  (https://arxiv.org/abs/2606.05646).

These are preprints, but they agree: unfiltered memory is noise, and a memory earns its context
when it is verified and shown at the moment it applies. That matches ADR 0014's finding that
seedling's own replay test could not tell a better log from a worse one.

## 4. Seedling's memory today, measured

Measured on this repository on 2026-11-08 with memory `active`:

- **The log.** 23 records: 20 live lessons, 3 supersedes, 24,265 characters of content.
- **Recall moment.** `seed.mjs start` is the only reader that shows lessons to an agent
  (`tracker/start/start.mjs`; `lessons.mjs` is a report). A session that never claims a ticket, a
  subagent, or a `/seed fix` run with no claim sees nothing.
- **Recall key.** An exact `feature` match plus every repo-global lesson.
- **Digest size.** Every in-scope lesson is printed in full:

  | Claimed feature     | Lines | Characters |
  | ------------------- | ----- | ---------- |
  | `harness-hardening` | 17    | 19,406     |
  | `agent-memory`      | 10    | 8,866      |
  | a new feature       | 9     | 8,556      |

  A new feature still receives 8.5KB: the repo-global lessons, whether or not they bear on the
  ticket.

- **What triggers a lesson.** 8 of the 20 lessons name a source file in their trigger, and most of
  the rest name a command (`git rm`, `execFileSync`, `npm run seed:reap`). None is about a
  feature as such.
- **Unreachable lessons.** `ticket-closure` and `worktree-sync` have no open Issues, so their
  lessons never print again, although the files they warn about are still edited.
- **Applied lines.** `seed.mjs lessons` reports "20 live lesson(s), 20 never applied". This is
  no evidence yet: applied lines shipped on 2026-11-05 (`c66b439`), and the only tickets closed
  since belong to the feature that built them.
- **Plumbing already in place.** `.claude/settings.json` routes `SessionStart`, `SubagentStart`,
  `PreToolUse`, `PostToolUse` and `Stop` through `seed.mjs hook`, and `hooks/dispatch.mjs` already
  returns `additionalContext`.

Seedling's digest is an **always-loaded core** (strategy A in the field), not an index: it pays
the full body cost at claim time and keys recall on the work item, the one key no surveyed system
uses. Its write side, by contrast, is stricter than most of the field.

## 5. Analysis

### 5.1 Leave behind

1. **Printing every lesson body at claim.** At 19.4KB the `harness-hardening` digest is about
   twice Claude Code's per-hook cap and nearly as large as its whole `MEMORY.md` budget, which
   holds an index, not bodies. Every converged system preloads one line per memory. Replace the
   bodies with an index line (§5.3, item 1).
2. **The feature slug as the gate.** Lessons attach to files and commands, which outlive the
   feature that found them; a closed feature buries its lessons. Keep `feature` on the record as
   provenance and as a filter for `seed.mjs lessons`, and stop letting it decide what an agent sees.
3. **Claim time as the only recall moment.** It is one moment per ticket, before the agent knows
   which files it will touch. Add recall at the moment of use (§5.3, item 2) and keep the claim
   digest as the index.
4. **Counting usefulness only from voluntary prose — once it proves thin.** Applied lines are too
   new to judge. The systems that do measure usefulness (Codex, Copilot) gather the signal
   mechanically, not by habit; watch the count before changing how it is gathered (§5.2, item 4).

Not worth picking up from the field: embedding stores and vector search (a 20-line log needs
none, and they break the plain-file, git-reviewable design ADR 0005 protects); mem0-style
in-place rewriting (conflicts with the append-only, `union`-merged log); and unreviewed
background consolidation like Copilot Dreaming (ACE's context collapse shows what wholesale
rewrites can lose).

### 5.2 Build upon

1. **Append-only log with supersede and tombstone.** This is Zep's invalidate-not-delete and
   Copilot's downvote in a form git can merge. Keep it unchanged.
2. **The write bar and the lesson shape.** The four-part test and When / Do / Check / Because
   match what VibeMemBench found works (verified, targeted experience) and what Gemini's extractor
   is told ("Default to no-op"). The `When:` line is already a trigger written in prose; make its
   path part machine-readable (§5.3, item 2).
3. **The Lesson sweep.** It is a background consolidation pass with a human review, the safe
   variant of the pattern (Gemini's inbox, not Copilot Dreaming). Have it also fill in the new
   `paths` field when it records a lesson.
4. **Applied lines and `seed.mjs lessons`.** This is the same idea as Codex's citations and ACE's
   helpful counter, and it beats most of the field, which measures nothing. Two changes make it
   produce data. First, ask at the point of use: once a lesson has been injected in a session,
   `seed.mjs close` lists it and asks for a verdict. Second, record a harmful verdict as well as an
   applied one (`Lesson <id8> wrong: <why>`), as ACE and Copilot do; a wrong verdict leads straight
   to a supersede.
5. **The guardrail and the four-state lifecycle.** Codex redacts secrets during extraction;
   seedling refuses the write and names the detector, which a reviewer can act on. Cursor's
   Automations docs warn that untrusted input "may lead to
   misleading or malicious memories". Keep both as they are.

### 5.3 Add new

In order of payoff, each one small enough to be its own Issue:

1. **An index digest plus a show command.** The claim digest prints one line per lesson — short
   id, type, and the `When:` text cut to about 150 characters — and `seed.mjs lesson <id8>` prints
   the full body. This is progressive disclosure, the pattern five systems converged on, and it
   shrinks the `harness-hardening` digest from 19.4KB to about 2.5KB.
2. **Path triggers.** An optional `paths` field (globs) on lesson records. The existing
   `PreToolUse` hook matches the target of `Read`, `Edit` and `Write` calls against it and injects
   the full lesson through `additionalContext`, once per session per lesson (remembered in
   `.seed/.local/`), whatever the feature. This mirrors Claude Code's `paths:` rules, and it lifts
   the closed-feature burial without bloating the claim. Command triggers for `Bash` (a pattern
   such as `git rm`) are the natural second step, since most of the remaining lessons name a
   command.
3. **A staleness check.** Lessons that name a file can be checked the way Copilot checks
   citations, at no model cost: when a lesson's `paths` match no file in the tree, the digest and
   `seed.mjs lessons` mark it `stale`, which makes it a tombstone candidate. This addresses the
   "implicit conflict" STALE shows models miss.
4. **Verdicts at close.** This is §5.2, item 4 as a mechanism: `seed.mjs close` names the lessons
   injected during the session and requires an applied, not-relevant or wrong line for each,
   so the count fills in without relying on habit.

Deliberately not on the list: an expiry date (ADR 0014 already rejects guessed obsolescence, and
items 3 and 4 give evidence-based retirement), and a repo-global index at `SessionStart` (it is
worth trying only once item 1 makes the index small enough to show in every session).

## 6. Open questions and unverified claims

- **ADR 0014's cap.** It defers a per-feature cap until "a scope crowding its digest" appears. At
  17 lines the `harness-hardening` scope arguably qualifies; §5.3 item 1 likely makes the cap
  unnecessary, since an index line costs a tenth of a body.
- **Trigger matching.** Claude Code's own `paths:` rules match Bash reads such as `cat`. Whether
  seedling's `PreToolUse` hook should parse Bash commands for file paths too is a design choice,
  not a research finding.
- **Unverified:** a built-in Claude Code background "auto dream" consolidation (community sources
  only); whether Cursor's in-editor Memories still work (conflicting forum posts); how many
  memories Copilot loads per session; whether ACE's Generator sees the whole playbook or a
  retrieved subset. None of these changes the analysis.
