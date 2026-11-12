Review of the diff between `HEAD` and a fixed point. Two axes always run, and Architecture runs when asked (step 2), each by its own parallel sub-agent where the host has sub-agents, so they don't pollute each other's context. Where it has none, the session runs the axes itself, in sequence (step 5). The session also runs the structural check itself. This skill then challenges the findings that quote a document, gives every finding a verdict, and reports every axis under its own heading.

The issue tracker is documented in `.claude/skills/seed/docs/issue-tracker.md`.

## Axes

- **Correctness** — does the code do what the spec and its Issues asked, and does it do it without bugs? A read against the spec, then a bug hunt: edge cases, error paths, races, broken invariants. Brief: [Correctness axis](review-correctness.md).
- **Standards** — does the code follow this repo's documented standards, the smell baseline, and the code-comments rules? Brief: [Standards axis](review-standards.md).
- **Architecture** — does the change follow the architecture document's structural conventions and what the Built sections say was built? Brief: [Architecture axis](review-architecture.md). Runs only when step 2 turns it on.

The **structural check** (`seed.mjs check-structure`) is mechanical, so no axis runs it: the session runs it in step 5 and reports its warnings under `## Architecture`.

## Severity

Every finding carries one of two severities.

- **Blocking** — the Batch cannot land until `/seed fix` resolves it. A blocking finding needs evidence of the kind its axis requires:
  - Correctness bug: a proposed reproducer — the existing test file it belongs in, the test source, and the failure it expects. It makes the finding a **blocking candidate** until `/seed fix` runs it ([Verdicts](#verdicts)).
  - Correctness requirement: the quoted line from the spec or Issue that the diff leaves unmet or gets wrong.
  - Architecture: the convention it breaks, quoted from the architecture document or the spec's Placement or Seams.
  - Structural check: the warning line itself.
  - Standards: the broken rule, quoted from a documented repo standard or from [code-comments](code-comments.md).
- **Advisory** — anything without that evidence: a smell, a judgement call, a suspicion with no reproducer. An advisory finding cannot stop the landing, so it needs no verification; its verdict decides what happens to it.

Code-comments findings are always blocking: the rule they break is their evidence, and they are never a judgement call. A documented repo standard that explicitly endorses what code-comments would flag still wins, and the finding is dropped.

## Verdicts

Every finding gets exactly one verdict, independent of its severity: severity says whether a finding can stop the landing, the verdict says what happens to it.

- **fix** — the change that settles it: the file, the hunk or symbol, and what changes, in one or two sentences. A blocking finding's verdict is always fix.
- **leave, because** — one of four reasons, each with its evidence. Nothing else is a reason.
  - _false positive_ — the `file:line` that already handles it, or a passing test that targets it; for a finding refuted in step 6, the skeptic's reason.
  - _conflicts_ — the standard, ADR, or spec line the fix would break, quoted.
  - _superseded_ — the fix verdict that settles it, named.
  - _not worth it_ — baseline smells only: the files or seams the fix would touch, weighed against what it gains.
- **ask** — a design choice the spec and the conventions leave open: the options and a recommended answer.
- **issue** — a problem that would exist had the change under review never been written: a suggested Issue title, routed through the findings fork in `.claude/rules/seedling.md`, and the session writes it with `seed.mjs new-issue` only once the user agrees.

**The default is fix.** A finding the change caused, whose fix stays inside the spec's area and interface, is fixed. A fix that would trip one of [implement](implement.md#stop-conditions)'s stop conditions — a file outside the area, an interface change, an open design choice — is an ask instead. A blocking finding stays fix even then, and the Batch halts on that stop condition.

**A Correctness suspicion without a reproducer is an ask** by default, carrying what was tried and a recommended next step. It is a false positive only with the `file:line` that handles it or a passing test that targets it, and a fix only once the session proposes a reproducer itself: the reproducer makes it a blocking candidate. Failing to write a reproducer is no evidence that the bug is absent.

**A Correctness blocking candidate is a fix pending reproduction.** `/seed fix` adds its proposed reproducer to the test file it names and runs it. A failure matching the expected one keeps it blocking, and the fix proceeds. A pass means no bug: the added test is removed, and the finding is reported as advisory with the verdict leave (_false positive_), the passing run its reason.

## Process

### 1. Pin the fixed point

Whatever the user said is the fixed point — a commit SHA, branch name, tag, `main`, `HEAD~5`, etc. — after setting aside the literal argument `architecture` if present (see step 2). If nothing else was specified, ask for it. A Batch passes its branch's merge-base with the default branch.

Capture the diff command once: `git diff <fixed-point>...HEAD` (three-dot, so the comparison is against the merge-base). Also note the list of commits via `git log <fixed-point>..HEAD --oneline`.

Before going further, confirm the fixed point resolves (`git rev-parse <fixed-point>`) and the diff is non-empty. A bad ref or empty diff should fail here — not inside parallel sub-agents.

The review reads committed work only. While the axes run, nobody writes to the working tree, the axes included: an edit made mid-review shows up in some axes' reads and not others, and a failing test written there turns the repo's gate red.

### 2. Architecture: on when asked

`architecture` among the invocation's arguments turns the Architecture axis on. `/seed implement` passes it for a Batch of two or more Issues, where Placement, Seams, and the Built sections can drift apart. A single-Issue Batch and a standalone review without it run Correctness and Standards.

### 3. Identify the spec source

Look for the originating spec, in this order:

1. `Ticket:` trailers and Issue references in the commit messages — every Issue the range touches, plus the spec beside them (`.seed/issues/<feature-slug>/spec.md`, per `.claude/skills/seed/docs/issue-tracker.md`).
2. A path the user passed as an argument.
3. A spec file matching the branch name or feature.
4. If nothing is found, ask the user where the spec is. If they say there isn't one, the **Correctness** axis skips its spec read, hunts bugs only, and says "no spec available" in its first line.

Collect each Issue's [ledger entry](../docs/issue-tracker.md#the-built-section), in the order the Issues closed: its `## Built` section plus the later commits carrying its `Ticket:` trailer (`git log --grep='Ticket: <issue path>' <fixed-point>..HEAD`). Together the entries are the Batch's ledger. Correctness and Architecture both read it.

### 4. Identify the standards sources

Anything in the repo that documents how code should be written, such as `CODING_STANDARDS.md`, `CONTRIBUTING.md`, or `.claude/rules/`. The Standards and Correctness axes also load [testing](testing.md) for every test in the diff.

On top of whatever the repo documents, the Standards axis always carries the **smell baseline**, a fixed set of Fowler code smells, and the **comment baseline**, the rules in [code-comments](code-comments.md). [review-standards](review-standards.md) holds the smell baseline and points the axis at code-comments.

### 5. Spawn every axis, in parallel

Every sub-agent gets the diff command, the commit list, and the brief below. Give pointers, not pasted text: a sub-agent reads the files it is pointed at itself, so the briefs and the skills they lean on cannot drift apart. Each brief ends the same way: "Label every finding **blocking** or **advisory** per the Severity section of [review](review.md), with the evidence a blocking finding needs, and attach a proposed change in the shape of a **fix** verdict in [review](review.md#verdicts). One line per finding, no preamble."

**Correctness** — point it at [review-correctness](review-correctness.md), the spec path, the Issue paths, and their ledger entries from step 3.

**Standards** — point it at [review-standards](review-standards.md), the standards sources from step 4, and [code-comments](code-comments.md). review-standards holds its brief and the smell baseline.

**Architecture** — only when step 2 turned it on. Point it at [review-architecture](review-architecture.md), [codebase-design](codebase-design.md), the resolved architecture document path or explicit absence (use [Architecture document](../docs/architecture-document.md)), the spec's `## Placement` and `## Seams`, and the ledger entries from step 3.

Sub-agents inherit the session's model; never pin one.

While the axes run, the session runs `seed.mjs check-structure` itself and keeps its output. Every unresolved warning is a **blocking** finding, its evidence the warning line. A warning is resolved only by restructuring or by an exemption with a reason in the check's configuration.

Where the host has no sub-agents, run the axes inline, in sequence: two passes, or three with Architecture, in the order above. Each pass starts from its own brief and reads only the files that brief points at. Write its findings down before the next pass begins, so one axis's reading does not colour the next.

### 6. Challenge document-quoting findings

A Correctness finding that quotes a requirement, or an Architecture blocking finding, is a claim about what a document means, and a reviewer can misread it. Before reporting one as blocking, give it to one skeptic — a fresh sub-agent with the finding, its quoted evidence, the diff command, and the brief: "Try to refute this finding. Read the quoted source and the code it points at. Reply `stands` or `refuted`, with one sentence of reason." A refuted finding is reported as advisory, carrying the skeptic's reason. Run the skeptics in parallel; where the host has no sub-agents, put each finding to yourself in turn, with only the quoted evidence and the brief in view.

A Correctness bug needs no skeptic: `/seed fix` runs its reproducer, and a failing reproducer is its own proof. A Standards finding quotes its rule beside the hunk, and a structural warning is the check's own output, both checkable at a glance.

### 7. Give every finding a verdict

The session running the review gives the verdicts: it alone holds the spec's area, the ledger, and every axis's findings at once.

1. **Re-read.** Read the code at each finding before judging it, never the finding's line alone. Start from the axis's proposed change, and keep, correct, or replace it.
2. **Judge.** Give each finding one verdict per [Verdicts](#verdicts).
3. **Challenge every leave.** Give all leave verdicts to one skeptic — a fresh sub-agent with each finding, its reason, the diff command, and the brief: "Try to overturn each leave verdict. Read the finding, its reason, and the code. Reply `stands` or `overturned` per finding, with one sentence of reason." An overturned leave becomes a fix, or an ask when the skeptic's reason names a design choice. Where the host has no sub-agents, put each leave to yourself with only the finding, its reason, and the brief in view.
4. **Check the fixes against each other.** Two fix verdicts that touch the same hunk with different intents become one fix and one leave (_superseded_), or one ask.

This step applies nothing. [implement](implement.md#the-batch-review) applies a Batch's fix verdicts; after a standalone review, the user applies them or asks the session to.

### 8. Aggregate

Present each axis that ran under its own heading — `## Correctness`, `## Standards`, and `## Architecture`, which also carries the structural check's warnings whether or not the axis ran — blocking findings first, then advisory. Each finding is one line: `<severity> · <finding> → <verdict>: <change | reason | question and recommendation | suggested Issue title>`. A blocking candidate keeps its reproducer block below its line, so `/seed fix` receives it intact. Do **not** merge or rerank findings across axes (see _Why separate axes_).

End with a one-line summary per axis: the finding count, how many are blocking, and the count of each verdict, so a finding without a verdict shows at a glance. A caller treats any blocking finding as a stop on landing; this skill only reports.

## Why separate axes

A change can pass one axis and fail another:

- Code that follows every standard but implements the wrong thing, or crashes on an empty input → **Standards pass, Correctness fail.**
- Code that does exactly what the issue asked but breaks the project's conventions → **Correctness pass, Standards fail.**
- Code that's standards-clean and correct but spread across files the spec's Placement never named → **Standards pass, Correctness pass, Architecture fail.**

Reporting them separately stops one axis from masking another.
