---
Title: Link issues to their commits via the Ticket trailer
Status: needs-triage
Blocked by: none
---

## What to build

The `Ticket:` trailer is the designed link between a commit and its reason
(`docs/WORKFLOW.md`, "A trailer, not a branch name"), but only `git log --grep` can follow
it today. Have the seed-ui server resolve, per issue, the commits whose trailer names that
issue's path, and show them in the expanded row — closing the loop the trailer was invented
for ("what code did this ticket produce?").

Open design questions for triage: where the git lookup runs (at `data.json` generation time
vs. a lazy per-issue server endpoint), cost on large histories, how renamed ticket paths are
handled (trailers in history point at pre-rename paths — e.g. this feature's own tickets 01–05
carry old-slug trailers), and what a commit row shows (hash, subject, date).

## Acceptance criteria

- [ ] TODO — filled in once the design questions are settled and the ticket is re-triaged
