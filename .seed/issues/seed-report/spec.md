---
State: effort
---

## Problem Statement

A person who meets a harness defect in a consumer has no route to seedling that they can start.

- **The consumer cannot fix it.** `sync` replaces the Seed bundle wholesale (ADR 0010), so an Issue in the consumer's tracker records work nobody there can do. The findings fork sends every pre-existing finding to that tracker all the same.
- **The routes on record are automatic, pulled, and unbuilt.** `harness-hardening/59` captures an uncaught `seed.mjs` error as a harness report under `.seed/harness-reports/` and lets the Lesson sweep write one; its Out of Scope reads "Agent-written reports outside the Lesson sweep." The improvement cycle reads lessons and harness reports in the consumer checkouts on the maintainer's machine, and puts "GitHub Issues as intake or queue" and "Evidence from a repository the maintainer has no checkout of" out of scope. Neither is built.
- **A defect a person notices has no route at all.** Workflow text that sends an agent wrong, a hook that denies a legitimate call, a command that prints a misleading message: each reaches seedling only when the maintainer remembers it. Agents work around such defects project by project instead: the improvement-cycle spec names `seed.mjs close` failing on a moved or removed path, recorded as a lesson in three logs, seedling's, grabit's, and velato's.
- **Files carry no notification.** The tracker doc names the cost of its design: "no cross-repo view, no notifications". Seedling's GitHub repository is private, has Issues enabled, and holds no open issue; `help.md` already names it, and `/seed implement` already runs `gh` for pull requests.

## Solution

In a consumer, `/seed report "<what went wrong>"` turns a description into a harness report and offers to send it.

1. **Write.** The agent checks that the defect is the harness's, drafts a report that stands on its own, and a script writes it under `.seed/harness-reports/` with the bundle version, platform, and Node version.
2. **Show.** The agent prints the exact text that would leave the repository and asks whether to send it.
3. **Send.** On a yes, the agent opens an issue on seedling's GitHub repository with `gh` and the report records its URL. On a no, or with no `gh`, no network, or no access, the file stays and is the report.

In seedling, the maintainer runs an intake step. Each open GitHub issue becomes a local Issue or is rejected, and closes; one that needs an answer from its sender waits. GitHub is the inbox; the files stay the tracker.

No unattended run sends a report.

## Approach

**Recommended:** A Seed command, `/seed report`, shaped like `/seed remember`: a reference that holds the judgment over a `seed.mjs report` script that holds the mechanics. The report is a file first, in the folder `harness-hardening/59` names; the agent sends it with its own `gh issue create --body-file`, as `/seed implement` runs `gh pr create`; a seedling-only skill empties the inbox.
**Why:** A person gets a route that works offline and without auth, and a notification when online. It costs three reversed Out of Scope lines, one more row in every consumer's router, one sentence of always-loaded text, and a second place the maintainer must empty.

#### Alternatives considered

- **File only** — `/seed report` stops at `.seed/harness-reports/`; the report reaches seedling through `sync`'s listing (#59) and the improvement cycle's collection. — trade-off: no GitHub and one reversed line instead of three, at the cost of a reader: both readers are unbuilt, and a consumer with no checkout on the maintainer's machine stays unreachable.
- **Send only** — the command drafts in a scratch file and sends on a yes; the consumer keeps nothing. — trade-off: no folder and no file format, at the cost of offline use, a way to send #59's captured failures, and the record that stops a second send.
- **A prefilled new-issue URL** — the command prints `https://github.com/Andi-Lo/seedling/issues/new?title=…&body=…` and the person submits in the browser. — trade-off: no `gh` and no token near the agent, at the cost of length (a stack trace overruns a URL), the duplicate search, and knowing the issue's URL afterwards.
- **A target for `/seed handoff`** — `handoff.md` already writes a portable note for a new directory or a colleague. — trade-off: no new command, at the cost of two of handoff's rules: it saves to the OS temp directory and references other artifacts by path, where a report must persist and stand alone.

## Seams

- **The report writer:** a pure function from a draft and the gathered facts to a report's text or a refusal.
- **The outgoing text:** a pure function from a report, the repository root, and the home directory to the text that leaves.
- **The command end to end,** through `seed.integration.test.mjs`, where `remember` is already driven against a scratch repository.
- **The text contract:** a presence test anchors each rule of the command to the section an agent reads it in.

Routing, drafting, the confirmation, and the intake are agent instructions with no executable seam.

## Placement

- **Area.** The Seed bundle: one Seed command, and one script feature for harness reports that `harness-hardening/59` shares. The intake is maintainer-only: a seedling-only project skill, the shape `consumer-bump` gives `/bump-consumers`.
- **Interface.** `/seed report`, which takes nothing, a description, or a report's path; and `seed.mjs report`. Everything else is internal.
- **Conventions it follows.** One reference per Seed command, flat, with a row in the router's Commands table (ADR 0011). Scripts grouped by feature, each command a thin I/O shim over a pure module, tests beside their module; bundle resources resolve relative to their module (ARCHITECTURE.md). Multi-line input travels as a file, as `remember --file` does. A rule lives in the text an agent reads when it acts (ADR 0007). Shipped text names only shipped mechanisms (ADR 0005). A command writes consumer data under `.seed/`; `sync` writes none of it (ADR 0010). Bundle code spawns no new executable: the agent runs `gh` from reference text (ADR 0002).

## Implementation Decisions

### The command

- `/seed report "<description>"` writes one harness report and offers to send it. `/seed report <report path>` offers to send an existing report, a captured one included. `/seed report` alone lists the unsent reports.
- One defect per invocation, as `/seed fix`.
- In the repository that holds the bundle's source, `seed.mjs report` refuses and names `/seed fix`: there a harness defect is an ordinary finding. It knows the source by comparing `origin` with the report target.
- The command works with `diagnostics.harnessReports` off. That key governs capture nobody asked for; an invocation is its own consent.

### Whose defect it is

- Before drafting, the agent answers the improvement cycle's routing question: would this bite any project that runs the Seed bundle? Yes covers the behaviour of a `seed.mjs` command, a hook, the gate, or `sync`, and text under a seedling-owned path: a Host's copy of the Seed bundle, the generated rules file, the Host shim entry, the Frozen hook block.
- A defect of the project's own code is declined in one line that names `/seed fix`.
- The findings fork gains one branch, in `fix.md` and in the always-loaded rules: in a project that installs seedling, a pre-existing finding under a seedling-owned path gets a suggested `/seed report` in place of a suggested Issue. The agent suggests; a person invokes.
- A workaround the project needs meanwhile is its own lesson, through `/seed remember`.

### The report file

- A report is one markdown file under `.seed/harness-reports/`, named by its title's slug as `seed.mjs new-issue` slugs a title. It is committed with the project; the command itself commits nothing.
- It opens with `Key: value` lines, as an Issue does: `Title`, `Bundle`, `Platform`, `Node`, `Created`, and `Sent` once it is sent. `Bundle` comes from the `VERSION` file beside the running bundle, so each Host's copy reports its own.
- The body has three sections: `## What happened`, `## Expected`, `## Reproduce`. The script refuses a draft that lacks one.
- A report stands alone, since its reader has no checkout. It quotes commands and their output, names bundle files by their path inside the bundle, and restates project code instead of quoting it.
- `## Reproduce` lists what the session ran and what it printed. A claim the session did not observe is marked unverified.
- The draft reaches the script as a file, `seed.mjs report --file <draft>`, and the script adds the facts.
- The script runs `scanForSecrets` on the draft before it writes. A hit refuses the write and names the detector, never the match. The agent then follows `/seed remember` step 5: explain, propose a redaction, write only what the person approved. No allow-pragma exists for a report.
- One report module serves this command and #59's capture. Whichever lands first creates the folder and the writer; the other extends them. A captured report adds #59's fields and its fingerprint.
- The Consumer config defaults exempt `.seed/harness-reports/**` from the structural limit, as they exempt `.seed/issues/**`.

### Sending

- After a write, the agent prints the outgoing text in full and asks one question: send this to seedling's repository? Only a yes given in this conversation, after the text was shown, sends.
- `seed.mjs report outgoing <report path>` writes the outgoing text to a file under `.seed/.local/` and prints it. The agent passes that file to `gh issue create --repo Andi-Lo/seedling --title <Title> --body-file <file>`, so the text shown is the text sent.
- The agent searches for a duplicate first. For a captured report it searches seedling's issues, open and closed, for the fingerprint. For a written report it reads the open issues' titles and names a likely duplicate; the person decides. A duplicate is not sent: its URL becomes the report's `Sent` value.
- `seed.mjs report sent <report path> <issue url>` writes the `Sent` line. A report that carries one is never offered for sending again, and `sync`'s listing counts only reports without one.
- No label is set: applying one needs a role a sender may lack. A report is known by its header block.
- On a no, the report stays unsent and nothing else happens. When `gh` is missing, unauthenticated, offline, or refused, the command says which, leaves the report unsent, and says the file is the report.
- A sent report's file is deleted by hand, like a Draft. No command prunes the folder.

### What leaves the repository

- The outgoing text is a header block and the report's body. The header holds a `seed-report` marker line, a line saying an agent drafted the report and its sender confirmed it, `Bundle`, `Platform`, `Node`, the report's file name, and a captured report's fingerprint.
- The outgoing text shows the repository root as `<repo>` and the home directory as `~`. The report file keeps the paths as they are.
- The script runs `scanForSecrets` on the outgoing text and refuses on a hit.
- The guardrail finds credential shapes only. The person's reading is the review for everything else, so the agent shows the text whole and never a summary of it.
- The script adds neither the repository's name nor its remote.

### Never unattended

- A Batch after its start gate, a Spike, and an improvement run never send a report.
- Once #59 gives the Lesson sweep its report route, a sweep may write a report, and the end report names its path and `/seed report <path>`.

### Seedling's inbox

- A seedling-only project skill reads the open issues of seedling's GitHub repository. It never ships.
- Every open issue there is inbox: the repository's GitHub Issues hold none today and track no work.
- For each issue it runs `/seed triage`'s steps 1 to 3: gather context with the redundancy and prior-rejection checks, recommend, verify the claim. It also reads seedling's history since the report's `Bundle` release.
- Three outcomes. **Accepted:** once the maintainer agrees, `seed.mjs new-issue` writes a local Issue in the Feature whose area holds the defect, or in `fixes`, naming the GitHub issue's number and the report's file name; a comment names the Issue's path; the GitHub issue closes. **Rejected:** the issue closes with its reason: fixed in a named release, a duplicate of a named Issue, or not the harness's. **Needs info:** one comment asks specific questions, in `/seed triage`'s template, and the issue stays open.
- Every comment opens with `/seed triage`'s disclaimer.
- A GitHub issue has a Draft's standing: raw input, never claimed, never named in a `Ticket:` trailer. The always-loaded rule "never reach for `gh issue` to find or close work" stands; the intake skill is the one place that reads and closes GitHub issues.
- Nothing writes to GitHub when the fix ships. It reaches the sender through a release and `sync`.

### Records

- An ADR records that reports arrive through GitHub while work stays in files. It names the three lines it narrows, and why a person's confirmation of the exact text and an inbox that holds no work answer the objections they rested on: the improvement cycle's "GitHub Issues as intake or queue" and "No transport and no review before sending is built", and #59's "Agent-written reports outside the Lesson sweep."
- `CONTEXT.md` defines **Harness report**: a file under `.seed/harness-reports/` that describes one harness defect met in a consumer, captured or written, unsent until it carries `Sent`. _Avoid_: bug report, issue.
- The router's Commands table gains `report`; `help.md` lists it under On-ramps; the README's command table gains its row; a Harness doc section describes the report, the sending step, and what leaves the repository.

## Testing Decisions

A good test checks what a caller sees: a pure function's return, or a command's output, exit code, and files. A rule an agent follows is tested as text.

- **Writer** (prior art: `log-validation.test.mjs`): the header fields, a refusal per missing section, a refusal that names the detector and not the match, a slug collision.
- **Outgoing text** (prior art: the same): the header block, both path replacements on Windows and POSIX paths, a refusal on a credential shape.
- **Command** (prior art: the `remember` cases in `seed.integration.test.mjs`): a written report, the unsent listing, `sent` writing its line, and the refusal when `origin` is the report target.
- **Text contract** (prior art: `spike-presence.test.mjs`): the reference carries the routing question, the confirmation rule, the `--body-file` call, the duplicate search, and the never-unattended rules; `fix.md` and the rules source carry the fork's branch.

## Out of Scope

- **Automatic capture.** `harness-hardening/59` owns it.
- **Sending without a person,** and several reports in one issue.
- **Any change to `/seed improve`.** Its collection reads checkouts only, and its consumer runs write no report.
- **Transcripts, session logs, and attachments.** A report holds text the person read.
- **Telling the sender about the fix,** and writing in a consumer from seedling.
- **A report target other than seedling's repository:** forks and a Consumer config key.
- **GitHub as a place to track work:** labels, milestones, assignees, agent briefs.
- **Reports about a project's own code.** Its own tracker holds those.

## Open Questions

- **Does the first version send to GitHub, or stop at the file?** — recommended default: it sends, as the Effort's last Issue, after the file slice ships alone; a report file has no built reader today, and the request names sending. Needs a human: a priority trade-off. All five known consumers are checkouts on the maintainer's machine, so building #59's `sync` listing and `improvement-cycle/01`'s collection first would deliver the same reports with no GitHub and one reversed line.
- **Does the command take improvement suggestions, or defects only?** — recommended default: defects only; a defect carries a claim the intake can reproduce, and a suggestion needs a grill with its sender, which turns the inbox into threads. Needs a human: a scope boundary. `/seed triage` names `enhancement` beside `bug`, and the tracker already holds 18 `ready-for-agent` and 10 `needs-triage` Issues.
- **Is the intake a seedling-only skill, or a shipped part of `/seed triage`?** — recommended default: seedling-only; no other project receives reports, and shipped text would name a mechanism most consumers lack (ADR 0005). Needs a human: a scope boundary. `triage.md` already speaks of comments, reporters, and `gh issue list`, and a consumer with a public repository has the same need.

## Further Notes

- **Firmest:** the write path, which copies `/seed remember`'s file-in, guardrail-first shape, and the agent running `gh`, which `/seed implement` does today.
- **Unexercised:** two claims about GitHub's permissions decide rules here and were not tested: a reader of a private repository may open an issue, and applying a label needs more than read access. The first Issue that sends proves both with a second account.
- **The fingerprint is #59's.** Until #59 lands, no captured report exists and the duplicate search is an agent's reading of titles.
- **`scanForSecrets` returns a detector's name, not the match.** This command refuses on a hit and needs nothing more. #59's "writes the report with the matching text replaced" needs a scanner that returns a span.
- **The source check is a third use of one missing mechanism.** The improvement cycle plans a source mark in Consumer config, and `fixes/09` names the same gap. Comparing `origin` works today and sends a fork's reports upstream.
- **A sent report can arrive twice,** once the improvement cycle's collection reads harness reports in a local checkout. The intake's Issue names the report's file name so the collection's skip rule matches it.
- **The `Sent` rule reaches into #59:** it changes what `sync`'s listing counts. `/seed tickets` adds that criterion to #59 while #59 is open; left in this spec alone, it ships unbuilt.
- **The always-loaded sentence costs every session in every consumer.** `fix.md` alone is the cheaper placement.
- **Build order, each slice shipping alone:** the file slice with the fork's branch; sending; the intake.
