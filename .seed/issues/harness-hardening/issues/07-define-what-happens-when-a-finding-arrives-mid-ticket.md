---
Title: Define what happens when a finding arrives mid-ticket
Status: done
Blocked by: none
---

## What to build

The harness now says how work is opened and closed, and nothing about the middle. When something turns up while implementing a ticket, an agent reasons from scratch about six things — in scope or not, fix or defer, which commit, which branch, which PR, recorded where — and answers them differently every time. Five findings across two sessions produced five different resolutions, and two of them shipped real work that no ticket describes: a commit with no `Ticket:` trailer in one PR, and a live gate fix written up as a Closure note on a ticket about shipping Skills.

The distinction that removes the reasoning is not "how big is it" but **counterfactual**: _would this problem still exist if this ticket had never been written?_

- **No** — it is a shortcoming of what this ticket is delivering. Fix it here. This is ordinary review, and routing it through a new ticket would be exactly the ceremony that makes people stop following the process.
- **Yes** — it is pre-existing and merely surfaced now. It gets its own ticket, then either a fix on the same branch closed with its own trailer, or `ready-for-agent` and walk away.

The escape valve for the trivial case is the same judgement a developer already makes: if it is not worth mentioning in the PR description, it does not need a ticket.

A ticket here is a **receipt, not a cycle** — it never implies grill → spec → review → separate PR. That misreading is the whole reason the rule feels heavy, so the wording has to say it outright.

This belongs in the always-loaded instructions rather than a Skill, for the reason ticket 05 already establishes: Skills are invoked, instructions are loaded, and "a finding just arrived" is precisely a moment before an agent decides anything.

Two mechanical holes let the wrong paths stay available, and both are defects in ticket 04's work found after it closed:

- `seed-close` does not check the current `Status:`, so it will re-close an already-closed ticket and append to it. That is how the mislabelled note reached a `done` ticket. A closed ticket is a historical record; the answer to "I found something after closing" is a new ticket, never a reopen.
- `--note` takes its text as a command-line argument, and `npm run` silently truncates any argument at its first newline. A multi-paragraph Closure note — the only kind worth writing — loses everything after paragraph one, silently, into both the ticket and the commit body. Verified: `npm run x -- --note "$(printf 'a\n\nb')"` arrives as `a`.

## Acceptance criteria

- [x] The always-loaded instructions state the counterfactual test and both paths, and say that a ticket here is a receipt rather than a cycle
- [x] `spec.md` records the reasoning, including the trivial-case escape valve
- [x] `seed-close` refuses a ticket whose `Status:` is already terminal, and names the recovery paths rather than just failing
- [x] A Closure note is supplied by file path, not as a command-line argument, so no part of it can be silently dropped
- [x] Passing the old argument-based flag fails with an explanation instead of truncating
- [x] `seed-start`'s printed next step and the tracker docs match the new flag
- [x] Both guards are covered by tests in the existing script test suite
- [x] `npm run format` and `npm run lint` pass

## Comments

Carries one commit that is not this ticket's work: `43a1470`, a cherry-pick of the tracker correction originally pushed to the ticket 02 branch. PR #16 was merged from the state just before that push landed, so the commit was stranded on a merged branch and would otherwise have been lost. It creates ticket 06 for the quality-gate fix in `ac8b3ad` and trims ticket 02's Closure note back to a pointer — the mislabelled note that motivated this ticket's terminal-status guard.

The `--note-file` design gained a constraint during implementation that the ticket did not anticipate: the note file is scaffolding, so `seed-close` must exclude it from staging the same way it excludes the session store. Without that, writing the note inside the working tree meant `git add -A` swept it into the commit, and a closure with no other work produced two commits instead of one. Caught by an existing test rather than in review.

Verified live rather than only under test: the old `--note` flag now prints its explanation instead of truncating, and re-closing ticket 04 is refused with the recovery paths named.

Carries one commit that is not this ticket's work: `43a1470`, a cherry-pick of the tracker correction originally pushed to the ticket 02 branch. PR #16 was merged from the state just before that push landed, so the commit was stranded on a merged branch and would otherwise have been lost. It creates ticket 06 for the quality-gate fix in `ac8b3ad` and trims ticket 02's Closure note back to a pointer — the mislabelled note that motivated this ticket's terminal-status guard.

The `--note-file` design gained a constraint during implementation that the ticket did not anticipate: the note file is scaffolding, so `seed-close` must exclude it from staging the same way it excludes the session store. Without that, writing the note inside the working tree meant `git add -A` swept it into the commit, and a closure with no other work produced two commits instead of one. Caught by an existing test rather than in review.

Verified live rather than only under test: the old `--note` flag now prints its explanation instead of truncating, and re-closing ticket 04 is refused with the recovery paths named.
