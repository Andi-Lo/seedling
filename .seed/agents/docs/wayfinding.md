# Wayfinding operations

How `/wayfinder` expresses its map, tickets, blocking, and frontier queries in this repo's tracker. The **map** is a file with one **child** file per ticket.

- **Map**: `.seed/issues/<effort>/map.md` — the Notes / Decisions-so-far / Fog body.
- **Child ticket**: `.seed/issues/<effort>/issues/NN-<slug>.md`, numbered from `01`, with the question in the body. A `Type:` line (`research`/`prototype`/`grilling`/`task`) sits in the body just after the frontmatter fence — it's not one of the three required frontmatter fields. A freshly-charted, unclaimed ticket starts at `Status: needs-triage` for HITL types (`grilling`, `prototype`, HITL `task`) or `Status: ready-for-agent` for AFK types (`research`, AFK `task`) — the same distinction the `Type:` line already encodes. `Status:` moves to `claimed` while being worked, `resolved` once answered (all in the standard frontmatter vocabulary — see `.seed/agents/docs/triage-labels.md`).
- **Blocking**: the frontmatter `Blocked by:` field lists blocking issue numbers (e.g. `Blocked by: 02, 03`). A ticket is unblocked when every file it lists is `resolved`.
- **Frontier**: scan `.seed/<effort>/issues/` for files that are open, unblocked, and unclaimed; first by number wins.
- **Claim**: set `Status: claimed` and save before any work.
- **Resolve**: append the answer under an `## Answer` heading, set `Status: resolved`, then append a context pointer (gist + link) to the map's Decisions-so-far in `map.md`.

`.claude/skills/seed/scripts/tracker/authoring/new-issue.mjs --type <research|prototype|grilling|task>` scaffolds a child ticket with this shape (`Type:` line, `## Question`) instead of the ordinary `to-tickets` shape — see `.seed/agents/docs/issue-tracker.md`'s Conventions section.
