# /seed improve — one improvement cycle, unattended

`/seed improve` takes work from the tracker to a pull request without asking a question on the way. It builds on a branch of its own, under the same bounds as a [Spike](spike.md), and its one hand-over is the pull request: the maintainer's decision is the merge, and the cycle never merges.

It runs unattended. Whatever opens a Host session in the repository with the prompt `/seed improve` drives it; [the trigger contract](../docs/improvement-cycle.md#the-trigger) says what that session needs. Where the Host has no subagents, every stage runs inline, in sequence.

The tracker is documented in `.claude/skills/seed/docs/issue-tracker.md`.

## Invocation

- **`/seed improve <issue path> [<issue path>…]`** builds the named Issues as one Batch ([Building a named Issue](#building-a-named-issue)).
- **`/seed improve keep`** and **`/seed improve discard`** settle the waiting branch ([Hand-over](#hand-over)). Neither takes an argument: one branch waits at a time.

Any other argument, or none, ends the run in one line: `/seed improve` builds named Issues only.

## One run at a time

Every run takes the lock and checks for a waiting branch before it reads anything else, and ends with the run's report.

### The lock

The lock is `.seed/.local/improve.lock` in the main checkout — the parent of `git rev-parse --path-format=absolute --git-common-dir` — holding the run's start time. Create it exclusively, so a second run cannot also take it:

```bash
(set -C; date -u +%Y-%m-%dT%H:%M:%SZ > "<main checkout>/.seed/.local/improve.lock")
```

When the file already exists, read its time. A lock older than a day belongs to a run that died: remove it and take it again. A younger one belongs to a running run: report the lock and stop. Remove the lock when the run ends, however it ends.

### The waiting branch

The cycle's branches carry the prefix `improve/`. A run does nothing while a branch with the cycle's prefix waits, locally or on `origin`:

```bash
git branch --list 'improve/*'
git ls-remote --heads origin 'refs/heads/improve/*'
```

A branch waits until its pull request is merged or closed, read through `gh` (`gh pr list --head <branch> --state all --json state`), or, with no pull request, until the maintainer keeps or discards it. Ancestry does not decide: a squash merge leaves the branch unmerged in git's eyes. Where `gh` cannot answer, the branch waits. With `land` off there is no pull request, so each run reports the waiting branch in one line and stops, until the maintainer keeps or discards it.

This rule caps the cycle at one improvement awaiting review and keeps it from building one piece of work twice.

## Building a named Issue

`/seed improve <issue path>` takes one or more Issue paths of one Feature, each `ready-for-agent`, and builds them as one Batch. It runs no ranking, no proposal, and no skeptic: a person wrote the Issue and marked it ready. It reads no lesson evidence, so it runs with memory `inactive` too. A path that names no Issue, an Issue of another Feature, or one in another status ends the run in one line naming it.

1. **Lock and wait.** Take [the lock](#the-lock) and obey [the waiting-branch rule](#the-waiting-branch).
2. **Read `land`.** `land` is read from the default branch's committed Consumer config when the run starts, never from the run's own worktree: `git show <default branch>:.seed/config.json`, `improve.land`, `false` when the file or the key is missing.
3. **Worktree and branch.** Create a worktree and a branch under the cycle's prefix, named for the Feature and the first Issue's number — `improve/<feature-slug>-<NN>` — off the default branch: `git worktree add <path> -b improve/<feature-slug>-<NN> <default branch>`, or the Host's own worktree tool where it names the branch. Everything below happens there.
4. **Batch.** Read [implement](implement.md) and work the Issues by `/seed implement`, with the start gate posted as a record and landing read from `improve.land`. A choice `/seed implement` would stop for is made, recorded in that Issue's Built section, and listed as an ask, so the pull request opens as a draft. The Batch review and the Lesson sweep run as usual. The cycle's [Stops](#stops) hold.
5. **Hand over** ([Hand-over](#hand-over)), then report ([The report](#the-report)).

A named Issue's discard writes no declined record: the claim never reached the default branch, where the Issue stays `ready-for-agent`.

## Hand-over

**With `land` on and a clean finish**, the run checks `origin` again before it pushes, and removes its own worktree and branch when another branch with the prefix is there: two machines can pass the waiting-branch check at once. Otherwise it pushes its branch and opens a pull request with `gh pr create`. With an ask or a blocking finding standing, it opens with `--draft`, each listed at the top of the description. The description then follows `/seed implement`'s end report.

**With `land` off**, the run stops with the branch local and the description drafted in its report, `/seed implement`'s own default. The maintainer keeps or discards the branch as a Spike's:

- **`/seed improve keep`** pushes the waiting branch and opens the pull request, as `land` on would, after the maintainer confirms.
- **`/seed improve discard`** removes its worktree and branch — `git worktree remove`, then `git branch -D`, since the branch was never merged — after the maintainer confirms. Name both before asking; neither can be undone.

Both take the lock. Neither takes an argument: each acts on the one waiting branch.

## Stops

A Spike's stops hold: rewriting shared history, destroying data outside the run's own worktree, editing CI or deployment config, touching secrets, and reaching the remote. Reaching the remote is the one Spike stop the cycle lifts, and only with `land` on. A stop is `/seed implement`'s `🛑` report; the branch stays local and waits like any other.

- **It never merges, never enables auto-merge, and never writes to the default branch.** It pushes only its own branch, and only with `land` on.
- **It never writes a seedling-owned path in a consumer, and never writes in another repository's checkout.** The seedling-owned paths are a Host's copy of the Seed bundle (`.claude/skills/seed/`, `.pi/skills/seed/`), the generated rules file (`.claude/rules/seedling.md`, `.pi/APPEND_SYSTEM.md`), the Host shim entry (`.pi/extensions/seed/`), and the Frozen hook block in `.claude/settings.json`. Work that needs one stops. Seedling's own Consumer config sets `improve.bundleSource`, which marks its repository as the bundle's source and makes the Seed bundle an ordinary path there. No other repository sets the mark.
- **A change to the cycle itself is an ask, so its pull request opens as a draft:** the `improve` section of Consumer config, this reference, its presence test, and a gate step removed or loosened.

## The report

The run's last message is its report: what it built, the branch or pull request, each ask, and the Batch's end report. A run with nothing to do says so in one line with the reason — a lock held, or a branch waiting, named. No report file is written.
