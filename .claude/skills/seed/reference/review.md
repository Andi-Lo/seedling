Reviews the diff from a fixed point to `HEAD` along separate axes, each run by its own parallel sub-agent where the host has sub-agents. The session then challenges document-quoting findings, gives every finding a verdict, and reports each axis under its own heading.

## Axes

- **Correctness** — does the code do what the spec and its Issues asked, without bugs? Brief: [Correctness axis](review-correctness.md).
- **Standards** — does the code follow the repo's documented standards, the smell baseline, the code-comments rules, and the size-limit rule? Brief: [Standards axis](review-standards.md).
- **Architecture** — does the change follow the conventions, decisions, and folder rules the architecture sources state, and the Built sections? Brief: [Architecture axis](review-architecture.md). Runs unless step 2 skips it, which it does only for a diff that changes no structure.

The session runs the **structural check** (`seed.mjs check-structure`) itself in step 5.

## Severity

Every finding is blocking or advisory.

- **Blocking** — the Batch cannot land until `/seed fix` resolves it. It needs its axis's evidence:
  - Correctness bug: a proposed reproducer — the existing test file it belongs in, the test source, and the expected failure. It makes the finding a **blocking candidate** ([Verdicts](#verdicts)).
  - Correctness requirement: the quoted line from the spec or Issue that the diff leaves unmet or gets wrong.
  - Architecture: the broken convention, quoted from a source resolved per [Architecture sources](../docs/architecture-document.md) or from the spec's Placement or Seams: a convention from the architecture document, the line of an ADR that states its decision, or a rule from a nested `AGENTS.md` or `CLAUDE.md`.
  - Structural check: the warning line.
  - Standards: the broken rule, quoted from a documented repo standard, from [code-comments](code-comments.md), or from the [size-limit rule](review-standards.md#size-limit-rule).
- **Advisory** — anything without that evidence. It cannot stop the landing and needs no verification.

Code-comments findings are always blocking, unless a documented repo standard explicitly endorses the flagged code; then the finding is dropped.

## Verdicts

Every finding gets exactly one verdict, independent of its severity.

- **fix** — the file, the hunk or symbol, and the change, in one or two sentences. A blocking finding's verdict is always fix.
- **leave, because** — one of four reasons, with its evidence. Nothing else is a reason.
  - _false positive_ — the `file:line` that already handles it, or a passing test that targets it; for a finding refuted in step 6, the skeptic's reason.
  - _conflicts_ — the quoted standard, ADR, or spec line the fix would break.
  - _superseded_ — the named fix verdict that settles it.
  - _not worth it_ — baseline smells only: the files or seams the fix would touch, weighed against the gain.
- **ask** — a design choice the spec and conventions leave open: the options and a recommended answer.
- **issue** — a problem that would exist without the change under review: a suggested Issue title, routed through the findings fork in `.claude/rules/seedling.md`. Run `seed.mjs new-issue` only once the user agrees.

**The default is fix.** A fix that would trip one of [implement](implement.md#stop-conditions)'s stop conditions (a file outside the spec's area, an interface change, an open design choice) is an ask instead; a blocking finding stays fix, and the Batch halts on that stop condition.

**A Correctness suspicion without a reproducer is an ask**, carrying what was tried and a recommended next step. It is a false positive only with the `file:line` that handles it or a passing test that targets it. It becomes a fix only once you propose a reproducer yourself, which makes it a blocking candidate. Failing to write one is no evidence that the bug is absent.

**A Correctness blocking candidate is a fix pending reproduction.** `/seed fix` adds its reproducer to the named test file and runs it; the expected failure keeps it blocking. A pass means no bug: remove the test and report the finding as advisory with leave (_false positive_), the passing run its reason.

## Process

### 1. Pin the fixed point

The fixed point is the user's argument other than `architecture`: a SHA, branch, tag, or `HEAD~5`. If there is none, ask. A Batch passes its branch's merge-base with the default branch.

The diff command is `git diff <fixed-point>...HEAD`; the commit list is `git log <fixed-point>..HEAD --oneline`. Stop here if `git rev-parse <fixed-point>` fails or the diff is empty.

The review reads committed work only. While the axes run, nobody writes to the working tree, the axes included.

### 2. Architecture: on unless the diff changes no structure

The Architecture axis runs by default. Decide whether it runs once step 3 has collected the ledger, taking the first rule that holds:

1. **Requested.** The argument `architecture` runs the axis whatever the diff holds.
2. **Structural paths.** Run `git diff --name-status --find-renames <fixed-point>...HEAD`. A path is structural when its status is `A` (added), `D` (deleted) or `R` (renamed or moved, printed with a score such as `R100`), and the path, or either path of a rename, lies outside `.seed/`. The resolved architecture document ([Architecture sources](../docs/architecture-document.md)) is structural whatever its status. Any structural path runs the axis.
3. **Opted in by the ledger.** A Built section or `Ticket:` commit body in the ledger that names a split, a move, a new export or a new seam runs the axis.
4. **Skipped.** With none of these, skip the axis. A diff whose every path outside `.seed/` is `M` (modified) or `T` (type changed) is the one reason: a small diff, a docs-only change or a single Issue is no reason to skip.

The decision is the first line under `## Architecture`, one of:

- `ran — <n> structural paths`
- `ran — opted in: <Issue>: <quoted Built line>`
- `ran — requested`
- `skipped — no structural change: <the command> lists <n> paths, all M or T, or under .seed/`

### 3. Identify the spec source

Find the spec, in this order:

1. The Issues the commits' `Ticket:` trailers and Issue references name, and the `spec.md` beside them.
2. A path the user passed.
3. A spec file matching the branch name or feature.
4. Ask the user. With no spec, the **Correctness** axis hunts bugs only and says "no spec available" in its first line.

Collect each Issue's [ledger entry](../docs/issue-tracker.md#the-built-section), in close order: its `## Built` section plus the later commits carrying its `Ticket:` trailer (`git log --grep='Ticket: <issue path>' <fixed-point>..HEAD`).

### 4. Identify the standards sources

Any file that documents how to write code, such as `CODING_STANDARDS.md`, `CONTRIBUTING.md`, or `.claude/rules/`.

### 5. Spawn every axis, in parallel

Give each sub-agent the diff command, the commit list, and pointers, never pasted text. End each brief with: "Label every finding **blocking** or **advisory** per [review](review.md#severity), with the evidence a blocking finding needs, and attach a proposed change shaped as a **fix** verdict ([review](review.md#verdicts)). One line per finding, no preamble."

- **Correctness** — [review-correctness](review-correctness.md), [testing](testing.md), the spec, the Issues, and their ledger entries.
- **Standards** — [review-standards](review-standards.md), [testing](testing.md), [code-comments](code-comments.md), and the standards sources.
- **Architecture**, unless step 2 skipped it — [review-architecture](review-architecture.md), [codebase-design](codebase-design.md), the resolved architecture document path or explicit absence, the resolved ADR directory or its absence, and the nested instruction files of the touched folders ([Architecture sources](../docs/architecture-document.md)), the spec's `## Placement` and `## Seams`, and the ledger entries.

Sub-agents inherit the session's model; never pin one.

Meanwhile the session runs `seed.mjs check-structure` itself. Every unresolved warning is a **blocking** finding. Only restructuring, or an exemption the user asked for with a reason in the check's configuration, resolves a warning. A note never blocks: it names a folder already past its limit at the merge-base, and the end report suggests an Issue that splits it.

Where the host has no sub-agents, run the axes inline, in sequence (Correctness, Standards, then Architecture): three passes, or two when step 2 skips Architecture. Each pass reads only what its brief points at and writes its findings down before the next begins.

### 6. Challenge document-quoting findings

Before reporting a Correctness finding that quotes a requirement, or an Architecture blocking finding, as blocking, give it to one skeptic: a fresh sub-agent with the finding, its evidence, the diff command, and the brief "Try to refute this finding against the quoted source and the code. Reply `stands` or `refuted`, with a one-sentence reason." Report a refuted finding as advisory. Run the skeptics in parallel; where the host has no sub-agents, put each finding to yourself with only its evidence and the brief in view.

A Correctness bug's reproducer is its own proof; Standards findings and structural warnings need no skeptic either.

### 7. Give every finding a verdict

The session gives the verdicts.

1. **Re-read.** Read the code around each finding. Keep, correct, or replace the axis's proposed change.
2. **Judge.** Give each finding one verdict per [Verdicts](#verdicts).
3. **Challenge every leave.** Give all leave verdicts to one skeptic — a fresh sub-agent with each finding, its reason, the diff command, and the brief "Try to overturn each leave verdict against the code. Reply `stands` or `overturned` per finding, with a one-sentence reason." An overturned leave becomes a fix, or an ask when the reason names a design choice. Without sub-agents, put each leave to yourself with only the finding, its reason, and the brief in view.
4. **Check the fixes against each other.** Two fix verdicts on the same hunk with different intents become one fix and one leave (_superseded_), or one ask.

This step applies nothing: [implement](implement.md#the-batch-review) applies a Batch's fix verdicts, and the user a standalone review's.

### 8. Aggregate

Report each axis that ran under its own heading — `## Correctness`, `## Standards`, `## Architecture` — blocking findings first. `## Architecture` always appears: it opens with step 2's decision line and carries the structural warnings, whether or not the Architecture axis ran. Never merge or rerank findings across axes. Each finding is one line: `<severity> · <finding> → <verdict>: <change | reason | question and recommendation | suggested Issue title>`, with a blocking candidate's reproducer block below it.

End with one line per axis: the finding count, the blocking count, and the count of each verdict. A caller treats any blocking finding as a stop on landing.
