# Work and review per Batch, not per Issue

The **Batch** — the Issues one worktree's branch carries to one PR — is the unit seedling works and
reviews in. One session works a Batch's Issues in dependency order, closing each one as it goes,
and one review over the whole diff runs before the PR. Decided 2026-10-27 while grilling the
`batch-workflow` change, ahead of v5.

The per-Issue workflow encoded a weaker model's limits: a fresh session per Issue to stay inside a
~150k-token "smart zone", and `/orchestrate` handing every Issue to a cold Sonnet subagent with a
prose handoff packet. A model with a native 1M-token window that can delegate on its own pays for
that design without needing it. An audit of `/orchestrate` (2026-10-27) found the spec read roughly
2N+1 times for N Issues, no look at any Issue's diff between closes, an Architecture review that
ran only when a run finished the whole spec, and an orchestrated Batch that could end with no Spec
review at all — `seed:close` checks that boxes are ticked, and the semantic read sat behind an
"ask me" rule a subagent cannot follow. A consumer feature had shipped green with every file in a
generic `lib/`.

## The rule

- **`/implement` works a Batch.** `/orchestrate` folds into it. Issues run strictly one after
  another, `seed:start` to `seed:close`, and `seed:start` refuses a second claim while the
  session's current Issue is open.
- **One start gate.** Before any code, the Batch shows the Issue order, the spec's area and
  interface with the `ARCHITECTURE.md` conventions that apply, the conditions that stop it, and
  whether to land. Silence takes the defaults. Landing — pushing the branch and opening the PR —
  happens only when the user said so at the gate; the default is no.
- **Checks at every close are mechanical:** the gate, ticked acceptance criteria, a **Built
  section**, and a structural check that warns when a folder exceeds its convention's limit or a
  new top-level folder appears.
- **One review per Batch,** before the PR, over the whole diff, on three axes in one pass: Spec,
  Standards, and Architecture. Architecture always runs. Findings in scope are fixed inside the
  Batch through `/fix`.
- **The Batch may re-plan within scope.** It may split or add Issues the spec's scope covers —
  next free number plus `--blocks` — and reports each at the end. A finding that would exist
  without the spec still needs the user's decision.
- **The main session builds.** It delegates only noisy work (broad searches, large reads, wide
  mechanical changes) or large self-contained Issues, giving the agent pointers and the earlier
  Built sections instead of prose. Parallel work runs only in separate worktrees on disjoint
  areas. No model is pinned.
- **The ledger is the Built sections.** Each Issue records at close the files, entry points, and
  seams it created, each new file with the convention it follows. The ledger survives compaction
  and a new session because it is committed with the Issue.
- **Architecture lives in conventions, not a map.** The spec fixes the feature's area and
  interface. `ARCHITECTURE.md` states the structural conventions, including how a folder groups
  its files once it grows. The Batch restructures before the PR when the structural check or the
  review finds drift.
- **A Spike builds an idea unattended.** `/spike` runs explore, spec, Issues, and a Batch on its
  own branch, decides design choices itself and records each in its spec, and stops only for
  irreversible actions. Its tracker files stay on its branch; the user keeps it as a PR or deletes
  it whole. A Spike never pushes on its own.

## Considered Options

- **Keep a fresh session per Issue** — rejected. Context capacity was its reason, and it no longer
  binds. It costs a context rebuild per Issue and fragments design across agents that each see one
  slice.
- **Rebuild `/orchestrate` as a separate, leaner skill** — rejected. Fanning out agents is native to
  the harness now; what `/orchestrate` carried that the harness does not is the Batch's rules, and
  those belong in `/implement`, which every Batch already runs.
- **Keep a Spec review per Issue as well** — rejected. Ticked acceptance criteria cover the
  mechanical part; a semantic read of one Issue repeats work the Batch review does with more
  context.
- **A module map in the spec** — rejected. It predicts structure before the code exists, goes stale
  by the second Issue, and stops at the folder level, so a flat dump inside a module still passes.
- **A ledger file beside the Issues** (`progress.jsonl`) — rejected. It adds a second format to the
  tracker and splits one Issue's story across two files.
- **Always ask before creating an Issue** — rejected for in-scope work. Every surprise in a long
  Batch would become a stop.
- **Plan an idea unattended and build it** (`/orchestrate`'s idea mode) — reshaped into the Spike.
  Planning unattended skips the grill, so it is acceptable only when the result is judged instead,
  on a branch that can be thrown away.

## Consequences

- `/orchestrate`, its planning reference, and its per-Issue Sonnet subagents retire. `/implement`
  loses its "ask me" rules, including the one that suppressed the Spec review inside subagents.
- `issue-tracker.md`'s "never run `seed:new-issue` on your own judgment" gains one exception: a
  running Batch's in-scope Issues.
- `/to-spec`'s Placement section names the area and interface only. `/to-tickets` writes Issues that
  point to the spec instead of retelling it, whoever runs them.
- The structural check's limits live in code configuration until **Consumer config** exists in v5.
- `/explore-spec` stays the way to explore an idea into a spec for grilling; the Spike is the way to
  judge an idea by its result.
- This runs before v5. [ADR 0011](0011-the-workflow-ships-as-one-seed-skill-bundle.md)'s command list
  changes accordingly, and three open `seed-bundle` Issues are revised to match.
- **Narrowed (2026-10-27), after the `batch-workflow` spec was written:** the Batch review gains a
  fourth axis, **Correctness** — a bug hunt for edge cases, error paths, races, and broken
  invariants. Findings carry one of two severities. A **blocking** finding stops the Batch from
  landing until `/fix` resolves it, and needs evidence: a failing test that reproduces it for
  Correctness, the quoted unmet requirement for Spec, the broken convention for Architecture, the
  broken documented or code-comments rule for Standards. Spec and Architecture blocking candidates
  are each challenged by one skeptic told to refute them; a Correctness reproducer is its own
  proof. **Advisory** findings are listed and never acted on automatically, so they need no
  verification. This replaces "findings in scope are fixed inside the Batch" above. Review
  subagents receive pointers to `codebase-design` and `code-comments` instead of their pasted
  text, and the `testing` reference gains guidance on property-based tests. Mutation testing is
  left out: it depends on each language's tooling and fits best as an optional gate step once
  **Consumer config** exists in v5.
- **Narrowed (2026-11-02):** [ADR 0013](0013-every-review-finding-gets-a-verdict.md) gives every
  finding a verdict and applies fix verdicts inside the Batch, replacing "advisory findings are
  listed and never acted on automatically" above.
- **Narrowed (2026-11-05):** four reviewers each reading the whole diff made a single-Issue
  Batch's review cost more than building it, and Correctness plus Standards found almost every
  real bug. Correctness absorbs the Spec axis: one reviewer reads the diff against the spec and
  Issues, then hunts bugs, and a quoted unmet requirement stays its blocking evidence and still
  meets a skeptic. The session runs the structural check itself, with no reviewer. The
  Architecture axis runs only for a Batch of two or more Issues, replacing "Architecture always
  runs" above. The review writes no files: a reproducer written into the working tree turned the
  gate red mid-review. The Correctness axis proposes each reproducer as a blocking candidate, and
  `/seed fix` writes and runs it, dropping the finding when it passes.
