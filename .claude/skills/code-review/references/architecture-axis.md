# Architecture axis

Judge the diff against the spec's `## Placement` and `## Seams` sections, in `/codebase-design`'s vocabulary (`skills/codebase-design/SKILL.md`).

Ask, per file or hunk where relevant:

- **Home.** Did every new file land inside Placement's declared Home? Quote any that landed elsewhere.
- **Interface.** Does the module expose only the one or two things Placement's Interface names as callers' imports? Flag anything else the diff makes importable from outside.
- **Seams.** Did any seam appear, move, or get added that Seams doesn't list? Quote the hunk.
- **Depth.** Apply the deletion test: if this module vanished, would its complexity reappear across callers (deep — it's earning its keep), or would it simply vanish with the module (a pass-through)?

Report: one line per finding, quoting the Placement/Seams text and the diff hunk it conflicts with. Keep it scan-able, no preamble.
