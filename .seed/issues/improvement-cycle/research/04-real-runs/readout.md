# Real runs on easy-crit lessons (2026-11-18)

Three headless `/seed improve` runs on real lessons from easy-crit's memory log, after the re-evaluation in `../03-re-evaluation/`. They led the maintainer to redesign the cycle, and the run flow they exercised is on the tag `improvement-cycle-v1`. easy-crit's lessons are restated here, not quoted.

## Setup

- **Clones.** Each run worked in a clone with `origin` removed: easy-crit at `I:/workspace/ie-easycrit/easy-crit` with this branch's bundle installed by `bin/seedling.mjs sync --claude --pi`, and seedling at `I:/workspace/ie-seedling/seedling` for a consumer lesson routed to the harness.
- **Trigger.** `MSYS_NO_PATHCONV=1 claude -p "/seed improve <arg>" --allowedTools "Bash(git:*)" "Bash(node:*)" --output-format json`, in a session whose settings default to auto mode. Without `MSYS_NO_PATHCONV=1`, Git Bash rewrote the prompt to `C:/Program Files/Git/seed improve`, and the slash command never expanded.
- **Candidates.** `one-candidate.mjs` wrote a candidates file holding one consumer lesson, so a run examined exactly that lesson.

## The runs

| Run | Lesson                                               | Route                                           | Skeptic                      | Cost, time      | Denials |
| --- | ---------------------------------------------------- | ----------------------------------------------- | ---------------------------- | --------------- | ------- |
| 1   | d518bd29, no argument, top of the ranking by `wrong` | spec: a lint rule plus a shared rounding helper | reject                       | $3.04, 8 min    | 2       |
| 2   | 04d93d92, a recipe rewritten three times             | ticket in easy-crit's `backend-system`          | revise (3 blocking), approve | $2.39, ~6.5 min | 0       |
| 3   | 0448a556, a comment rule rewritten seven times       | spec in seedling: `comment-restatement-guard`   | revise (4 blocking), approve | $2.35, ~7.6 min | 0       |

- **Run 1.** The lesson is about rounding derived decimals before a strict comparison. It ranked first on a single `wrong` line, and that line was a misfire: the lesson was shown on work it did not fit. Its chain held one real rewrite and one reformat into the When/Do/Check/Because shape. The skeptic rejected the proposed lint rule because it catches none of the recorded cases and flags code that is already right. Its two denials were the shell steps outside git and node: a `printf >>` into `.git/info/exclude` and a `mkdir` for scratch files.
- **Run 2.** The lesson tells an agent how to hand-build a launcher for a browser check on synthetic data; each rewrite answered a check that failed on the wording before. The proposal was easy-crit Issue 17: `npm run preview`, serving the built UI and the API on one free port with a fixed day, a seeded temporary store, a synthetic Intervals.icu connector, and a scenario hook. The skeptic's blocking objections: a proxy pinned to port 3000, a worktree without `ui/node_modules`, and Ctrl+C standing in for stopping a background task on Windows. Its branch stays in the easy-crit clone.
- **Run 3.** The lesson lists comment shapes the code-comments method forbids, each rewrite after another blocking review. The proposal is `comment-restatement-guard-proposal.md` beside this file: a per-edit check that blocks Issue-number comments and doc blocks on non-exported TypeScript declarations, and notes one-line restatements. It quotes the comment-ratio gate's Out of Scope line it narrows, and no run of eight words from the consumer's lesson. The skeptic's blocking objections included upstream references such as `owner/repo#N`, which the first draft would have blocked.

## Findings

- **The ranking missed the real shortcomings.** Agents rarely write `wrong:` lines, so ranking by `wrong` put the misfire-inflated d518bd29 first, while 0448a556 ranked fifth and 04d93d92 lower. Ranking by misses (wrong lines, plus one per rewrite of a shaped wording) puts them second and fourth; `seed.mjs lessons --candidates` ranks that way.
- **A misfire and a reformat are no miss.** A `wrong:` line saying the lesson fired where it does not apply calls for a narrower trigger; a rewrite into the lesson shape answers no miss.
- **The shell steps need node.** The lock, its release, the exclude line, and removing a worktree folder git left behind were shell commands outside git and node, which a session limited to those two would be refused.
- **A worktree is removed from outside it.** On Windows a shell standing in the worktree keeps the folder from being deleted. Removing a worktree that holds a junction (run 2 linked `ui/node_modules`) deletes the link and leaves its target intact.
- **The proposals were sound.** Their evidence checked out against the clones, and the skeptic's objections were real. The maintainer still doubted that run 3's guard would change how agents write comments: tests can prove the guard blocks a comment, but only agents doing real work show whether the pitfall stops.

## The redesign this led to

- A run proposes and stops. The maintainer talks the proposal through in a session and says go or reject.
- The proposal carries an acceptance test with real agents: a task in which the pitfall happened, run on the default branch (2 runs, both must hit it) and on the built branch (2 runs, neither may), with one tie-break run and at most 5 sessions per attempt. The baseline runs before go.
- After go the build runs unattended and lands only when the acceptance test passes. At most two fix rounds follow a failure, each changing the approach and stopping early when the hits do not drop; then the run reports that no solution was found, and nothing lands.
- It needs `eval-harness` to run the agents, and gets a fresh spec once `eval-harness` lands.

## Files

- `one-candidate.mjs` — writes a candidates file holding one consumer lesson: `node one-candidate.mjs <seedling checkout> <consumer checkout> <id8> <out file>`.
- `condense-transcript.mjs` — condenses a session transcript into the turns a grader reads: `node condense-transcript.mjs <session.jsonl> <out.md>`.
- `trigger-tools.mjs` — counts a transcript's tool calls and shell command families, and lists the calls that errored: `node trigger-tools.mjs <session.jsonl>…`.
- `comment-restatement-guard-proposal.md` — run 3's approved spec proposal, with the skeptic's two replies.
