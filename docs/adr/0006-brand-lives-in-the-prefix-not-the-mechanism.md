# The brand lives in the prefix, not in the mechanism

The `.scratch` → `.seed` rename settled where Seedling's branding is allowed to live:
[branding ticket 01](../../.seed/issues/branding/issues/01-naming-vocabulary-for-the-scratch-rename.md)
(2026-08-16) renamed the outer tooling layer (`.seed/`, `seed:*`) and explicitly ruled
"No metaphor forced into verbs or CLI/error output — keep `new-issue`, `validate`,
`index`, not `plant-issue`/`germinate`." But that rule lived as an out-of-scope bullet
inside a resolved grilling ticket — invisible at the moment it mattered. On 2026-08-30
the `tracker-lifecycle` effort named its zero-decision capture bucket `seedbed` with a
`seed:sow` command (plus "transplant" and "compost" as downstream vocabulary), wrote it
into a spec and a ticket, and reverted it the same day when the rule was remembered. This
ADR promotes the rule to a standing decision so the next naming moment finds it. (Not
architecture in the structural sense — but this shelf already records content and process
decisions ([ADR 0004](0004-seedling-owns-skill-content.md)), and mechanism naming is as
load-bearing as any of them: it's what every future contributor and agent greps for.)

## Considered Options

- **Garden vocabulary throughout the mechanisms** (`seedbed`, `seed:sow`, transplant,
  compost) — rejected, despite genuinely better names in isolation (`sow` says
  "scatter without deciding where it grows" in one word). Three costs: **legibility** — a
  newcomer, human or agent, must decode a private metaphor before the tracker is usable;
  `wontfix` explains itself, `compost` doesn't. **Searchability** — standard tracker
  jargon is what people grep for and what agents pattern-match against; a themed synonym
  breaks both. **Unbounded creative debt** — once one mechanism is themed, every future
  mechanism demands a themed name, and naming stops being a default and becomes design
  work with drift risk.
- **Case-by-case taste** — rejected; it's exactly what nearly shipped `seed:sow`. With no
  written rule, the more charming name wins at decision time.
- **Prefix-only rule, recorded as an ADR** — chosen.

## The rule

The `seed`/`.seed` prefix is the only brand carrier in mechanism space: directory names,
npm scripts, script filenames, CLI and error output, frontmatter fields, statuses.
Everything after the prefix is plain technical jargon — `seed:new-issue`,
`seed:validate`, `seed:close`; a capture bucket gets an `intake`/`inbox`-class noun, not
`seedbed`. Metaphor is welcome one layer up, in prose surfaces: docs voice, README, and
the deferred mascot/brand-voice effort (branding map, Out of scope). A doc may joke that
the wontfix pile is compost; a script may not be named that.

## Consequences

- `tracker-lifecycle` ticket 02 reverted from `seedbed`/`seed:sow` to technical working
  names; the final noun is a triage question bounded by this rule.
- A future proposal for a themed mechanism name must revisit this ADR first, not get
  decided inline — the near-miss showed inline decisions don't surface the rule.
- The mascot/brand-voice effort, whenever it happens, has a clean boundary: every prose
  surface, no mechanism surface.
