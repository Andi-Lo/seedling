# Triage Labels

The skills speak in terms of five canonical triage roles. This file maps those roles to the actual label strings used in this repo's issue tracker.

| Label in mattpocock/skills | Label in our tracker | Meaning                                                                                                                                                                     |
| -------------------------- | -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `needs-triage`             | `needs-triage`       | Maintainer needs to evaluate this issue                                                                                                                                     |
| `needs-info`               | `needs-info`         | Waiting on reporter for more information                                                                                                                                    |
| `ready-for-agent`          | `ready-for-agent`    | Fully specified, ready for an AFK agent                                                                                                                                     |
| `ready-for-human`          | `ready-for-human`    | Requires human implementation                                                                                                                                               |
| `wontfix`                  | `wontfix`            | Will not be actioned                                                                                                                                                        |
| _(none — repo-specific)_   | `done`               | Work complete and verified; not a triage role, but the terminal `Status:` value once an implementation ticket is finished                                                   |
| _(none — repo-specific)_   | `resolved`           | Terminal `Status:` for a research/decision ticket (`Type: research`/`decide`, see `issue-tracker.md`'s Wayfinding section) — the question was answered, not code shipped.   |
| _(none — repo-specific)_   | `superseded`         | Work will not proceed under this ticket; replaced by a newer ticket that covers the same goal differently. Pair with a `Superseded by: NN` line near the top of the ticket. |
| _(none — repo-specific)_   | `claimed`            | Wayfinder-only: a decision ticket has been picked up and is being worked, but isn't `resolved` yet. See `issue-tracker.md`'s Wayfinding section.                            |

A freshly-charted, unclaimed wayfinder ticket doesn't get its own status — it starts at the ordinary `needs-triage` or `ready-for-agent` role above, chosen by the ticket's `Type:` line (HITL types default to `needs-triage`, `research` defaults to `ready-for-agent`). See `issue-tracker.md`'s "Wayfinding operations" section for the full rule.

When a skill mentions a role (e.g. "apply the AFK-ready triage label"), use the corresponding label string from this table.

Edit the right-hand column to match whatever vocabulary you actually use.
