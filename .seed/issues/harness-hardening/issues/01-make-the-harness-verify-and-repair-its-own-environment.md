---
Title: Make the harness verify and repair its own environment
Status: ready-for-agent
Blocked by: none
---

## What to build

Starting a session in a checkout that isn't ready — a fresh clone, a checkout where dependencies were never installed, or a worktree created outside the repo root — currently produces two silent-then-loud failures: the per-edit format/lint hook skips its work without saying anything (every step is wrapped in a swallow-everything `catch`), and then the `Stop` gate hard-blocks the turn with a raw package-manager error, at the point the agent has the least context left to interpret it.

After this ticket, the harness tells you what's missing and how to fix it **before the first edit**, and a formatting step that can't run because the tool isn't installed is never silent. A missing-dependency fault and a best-effort failure ("this file can't be parsed") are different things and must be reported differently — the first is an environment fault the gate exists to prevent, the second is genuinely optional.

This ticket also removes a recurring manual chore in the same area: merging a branch where both sides closed tickets currently conflicts on the generated tracker index. Because that file is fully derived from the ticket files, a conflict in it is never semantically real — the correct content is always whatever regeneration produces. Resolve it automatically using a merge behaviour that ships with the repo and needs no local git configuration, and regenerate the index after a merge so the intermediate state doesn't reach a commit. See [spec.md](../spec.md) §1 for why a custom merge driver was rejected.

One more piece of self-maintenance belongs here, because it's the same category — repairing state the harness itself created. Branches and worktrees accumulate with no disposal step, so debris builds until cleanup feels like the workflow's fault rather than a missing step. Reaping anything whose commits are already ancestors of the default branch is safe by construction; it must never touch unmerged work or the release branch.

A setup entry point should exist for the agent (and you) to be told to run — velato's equivalent is the reference for what it needs to cover: verifying the required Node version before anything else, and installing.

## Acceptance criteria

- [ ] A setup command exists that verifies the required Node version and installs dependencies, failing with actionable guidance when the version is too old
- [ ] Starting a session in a checkout with no installed dependencies reports what's missing and names the setup command, before any file is edited
- [ ] The per-edit format/lint hook surfaces a missing-tool error instead of swallowing it, while continuing to swallow genuine best-effort failures
- [ ] Merging two branches that both closed tickets produces no conflict markers in the generated index, on a fresh clone with no local git configuration
- [ ] The generated index is regenerated after a merge/pull/rebase, so a garbled intermediate state doesn't survive into a commit
- [ ] A command reaps branches and worktrees whose commits are already ancestors of the default branch, and refuses to touch anything unmerged or the release branch
- [ ] `npm run format` and `npm run lint` pass, and the new behaviour is covered by tests in the existing hook/script test suite
