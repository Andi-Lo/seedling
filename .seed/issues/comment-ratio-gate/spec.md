## Problem Statement

Agents write essay-length comments over trivial code. The real case: a 13-line `//` block justifying one line, `export const DEFAULT_STEP_TIMEOUT_MS = 150_000;` (commit `78e382f`, trimmed a commit later at `95282dc`). `.claude/skills/code-comments/SKILL.md` and the `code-review` skill's Standards axis already say "don't do this," but both are advisory: an agent can skip a skill, and review happens after the fact. Nothing stops the essay from landing.

## Solution

A `PostToolUse` hook on `Write|Edit`, alongside `format-and-index.mjs` and `seed-check-ticket-hook.mjs`, blocks an edit whose comment content is disproportionate to the code it documents. It must catch the `78e382f` shape without flagging this repo's own dense-but-legitimate library files. It must not gate the user's own hand-written comments — only edits Claude Code itself makes trigger `PostToolUse` hooks, so a human editing in their own editor is already outside the gate's reach; no further opt-out is needed for that case.

## Approach

**Recommended:** Comment-run-to-statement ratio, modeled on `quality-gate-steps.mjs`'s config-class split (commit `8e99278`, "Ship setup-steps.mjs as a config-class copy seam").
**Why:** It catches the actual failure (a long comment over a short statement) without flagging this repo's legitimately dense files, where long comments sit over equally long implementations. A flat per-file percentage does not have that property (see Open Questions).

### Alternatives considered

- **Flat per-file percentage** (the idea as first proposed: comment lines ÷ non-blank lines, threshold 25%) — works over the whole file on every edit. Trade-off: matches house style at the cost of blocking it — 22 of the 25 densest files in `.claude/hooks/lib/` and `.seed/scripts/lib/` already exceed 25% comment density and would fail on their next edit, for reasons unrelated to the essay problem (see Open Questions for the numbers).
- **Ratio on the edit's own diff** (`new_string`/`content` from the tool call, not the whole file) — narrows scope to what this edit actually added, so an edit to a dense pre-existing file isn't penalized for context it didn't write. Trade-off: scores only the new text at the cost of missing an essay appended in small increments across several edits, and of scoring a small targeted edit (e.g. a two-line fix inside a large function) against a denominator that doesn't include the surrounding code it sits in.
- **Contiguous-comment-run cap alone** (flag any block of more than _N_ consecutive comment lines) — directly targets "wall of comments," which is the shape of the `78e382f` essay. Trade-off: catches the essay shape at the cost of also flagging legitimate long module docblocks — `scripts/lib/dist-manifest.mjs`'s 62-line header, `scripts/lib/force-resolver.mjs`'s 18-line block over `createForceResolver` — that document real depth, not a trivial line.

## User Stories

1. As an agent editing a `.mjs`/`.js` file, I want a blocking hook to fire before a disproportionate comment lands, so I fix it in the same turn instead of leaving it for review.
2. As an agent, I want the block reason to name the offending line range and the rule, so I can fix it without re-deriving the metric myself.
3. As an agent editing a file that already carries the mandatory ownership header (`// Seedling's, overwritten on every apply...` / `// Yours...`) or a leading module-level JSDoc block, I want that block exempted, so the gate doesn't fight house style.
4. As the maintainer (Andi), I want to hand-edit any file, including through Claude Code, with as many comments as I want, without the gate blocking me.
5. As the maintainer, I want the threshold and exemptions in one project-owned file I can tune, without touching seedling-owned scanning logic.
6. As an agent, I want the gate to skip Markdown, JSON, and other non-code files, so prose documentation is never scored as code comments.
7. As an agent, I want the gate to run fast enough not to be felt as latency on every edit — it must stay a synchronous, in-process line scan like the rest of `.claude/hooks/`, not a subprocess.

## Seams

The `PostToolUse Write|Edit` seam every other per-edit hook already uses (`format-and-index.mjs`, `seed-check-ticket-hook.mjs`): stdin carries `tool_input.file_path` and `tool_input.new_string`/`.content`, stdout carries `{}` or `{"decision":"block","reason":...}`. The `SEED_SKIP_COMMENT_GATE` environment variable is the wrapper's one further seam: the maintainer's session-wide bypass, read before the scanner runs. The pure decision function is the actual test seam — same split as every hook in `.claude/hooks/lib/`, unit-tested via `node:test` without spawning the CLI wrapper or Claude Code itself.

## Placement

- **Home.** `.claude/hooks/comment-ratio-gate.mjs` (thin CLI wrapper) + `.claude/hooks/lib/comment-ratio.mjs` (pure scanner and decision function, seedling-owned) + `.claude/hooks/lib/comment-ratio-config.mjs` (project-owned config-class file: threshold, exemptions — the `quality-gate-steps.mjs` pattern from commit `8e99278`). No new top-level directory: this repo groups hook code by kind under `.claude/hooks/` and `.claude/hooks/lib/`, not by feature, and every other quality gate (`env-block`, `ticket-creation-guard`, `format-and-index`) follows that grouping.
- **Import and export surface.** `comment-ratio.mjs` exports one function, `planCommentRatioGate(filePath, content, config)`, returning `{ block: boolean, reason?: string }` — mirrors `planEnvBlock`'s shape. `comment-ratio-config.mjs` exports the config object (threshold, run-to-statement ratio, exemption patterns) the same way `quality-gate-steps.mjs` exports `GATE_STEPS`. The CLI wrapper is the only caller of either; nothing else imports this module.
- **Convention it follows.** Grouping by kind, per the existing `.claude/hooks/` + `.claude/hooks/lib/` split — confirmed against `CONTEXT.md`'s Ownership class glossary (`harness` vs `config` class) and commit `8e99278`'s config-class copy seam.

## Implementation Decisions

- **Metric:** for each contiguous comment run (`^\s*(//|/\*|\*)`, blank lines do not break a run) of at least 6 lines, compare its length against the line count of the code it immediately precedes, through the end of the brace-balanced block that code opens (or a single line, for code that opens none). Block when the run is at least 3x that following code's length. This is what a flat file-level ratio cannot do: it flags a long comment over a short statement (the `78e382f` essay: 13 lines over 1 line, ratio 13) while passing a long comment over a long implementation (`force-resolver.mjs`: 18 lines over an 18-plus-line function body, ratio ~1).
- **Scope:** the ratio is computed over the edit's resulting file content on disk after the edit lands (read the file post-write, not just `new_string`), so a run split across two separate small edits is still caught whole. `.mjs`/`.js` files only; `.md`, `.json`, and every other extension pass unconditionally.
- **First-block exemption:** the first comment run in the file is exempt unconditionally — it covers both class of mandatory ownership header (`// Seedling's, overwritten...` / `// Yours...`) and a leading module-level JSDoc block, without needing to special-case either string.
- **Config-class exemption:** the config file's `exemptFiles` list names the `.mjs`/`.js` config-class files every consumer receives (a subset of `CONFIG_OVERRIDES` in `scripts/lib/dist-manifest.mjs`), matched by repo-relative suffix; those files are exempt outright. This is what keeps `scripts/setup-steps.mjs`'s legitimate 16-line comment over an empty `SETUP_STEPS = []` array from tripping the gate: that file is the maintainer's own config surface, edited on purpose and rarely, the same class of file the maintainer asked not to be gated on.
- **Block reason:** names the file path, the comment run's line range, and the rule ("N comment lines over M lines of code — see `.claude/skills/code-comments/SKILL.md`"), so the agent can act without re-deriving the metric.
- **Registration:** add a `PostToolUse`/`Write|Edit` entry in `.claude/settings.json` alongside the two existing ones. Add `.claude/hooks/comment-ratio-gate.mjs` and `.claude/hooks/lib/comment-ratio.mjs` to the `copy` tier in `scripts/lib/dist-manifest.mjs`'s file list and the `.test.mjs` file to `exclude` (no test ships from the copy tier); add `.claude/hooks/lib/comment-ratio-config.mjs` to `CONFIG_OVERRIDES`. Add a bullet to `.seed/agents/docs/quality-gate-hooks.md` describing the hook, its Reconfiguring entry (tune threshold/exemptions in `comment-ratio-config.mjs`), and a Caveats note about the line-based scanner's blind spot (below).

## Testing Decisions

`.claude/hooks/lib/comment-ratio.test.mjs`, `node:test`, run via `npm run test:scripts` — same harness as every other hook's decision function (`env-block.test.mjs`, `ticket-creation-guard.test.mjs`). Cases to cover: the `78e382f` essay shape (block), `force-resolver.mjs`'s and `dist-manifest.mjs`'s real comment runs (pass), a first-block ownership header alone (pass), a file on `CONFIG_OVERRIDES` with a disproportionate comment (pass, exempted), and a non-`.mjs`/`.js` file (pass unconditionally). No CLI-wrapper-level test exists for any hook in this repo (`quality-gate-hooks.md`'s "Manually verifying a hook's stdin/stdout wiring" documents a manual stdin/stdout check instead of an automated one) — follow that precedent rather than adding a first one here.

## Out of Scope

- Scoring anything other than `.mjs`/`.js` — `.md` is prose and explicitly excluded; other languages aren't present in this repo today.
- Any human/agent authorship signal beyond the existing `PostToolUse` boundary (no `CLAUDE_*` env var, no session marker) — the boundary already excludes hand-edits made outside Claude Code. The one exception: `SEED_SKIP_COMMENT_GATE=1` lets the maintainer skip the gate for edits Claude Code itself makes on their behalf (e.g. asking Claude to write an intentionally long comment), where the `PostToolUse` boundary alone doesn't help.
- String- or template-literal-aware parsing (distinguishing a `//` inside a string from a real comment) — out of scope for a dependency-free line scanner; see Further Notes.
- A repo-wide `Stop`-gate sweep of comment density — this spec covers only the per-edit `PostToolUse` gate.

## Open Questions

- **Is 25% (the user's proposed flat file-level threshold) too much or too little?** Recommended default: drop the flat-percentage metric entirely in favor of the comment-run-to-statement ratio above — this isn't a threshold-tuning question, the metric itself needs to change. Evidence: a naive comment-lines ÷ non-blank-lines scan over `.claude/hooks/lib/` and `.seed/scripts/lib/` puts 22 of the 25 densest files above 25% (`foreign-claim.mjs` 60%, `regen-index-after-merge.mjs` 54%, `quality-gate-steps.mjs` 50%, down to `session-start.mjs` at 21%) — files that are dense because of the mandatory 2-line ownership header and JSDoc blocks on otherwise short files, not because of essay comments. 25% would block the house style on its next edit, repo-wide, on day one.
- **Is a 6-line run / 3x ratio the right cut for the run-to-statement metric?** Recommended default: yes, as a starting point — it separates the two measured cases cleanly (essay: 13 lines over 1, ratio 13; `force-resolver.mjs`: 18 lines over an 18-plus-line function, ratio ~1) with a wide margin, but only two real data points were measured against it. This is a judgment call on false-positive tolerance the exploration can't fully settle without more edits going through the gate.
- **Does a line-based scanner's blindness to `//` inside a string or template literal matter here?** Recommended default: no — accept it, matching every other hook in `.claude/hooks/` (all line-based, all dependency-free). The failure mode is a false block (an agent has to rephrase or the maintainer tunes an exemption), never a silent miss of a real essay, since a `//` inside a string is rare in this repo's `.mjs` sources and would only ever make the gate over-fire, not under-fire.
- **Should test files (`*.test.mjs`) be scored?** Recommended default: yes, same rule, no exemption — nothing found in this repo suggests test files should carry heavier comment cover than source files, and exempting them would just be a hole an essay could hide in.

## Further Notes

Firmest: the metric choice and its numbers — both were measured against real files in this repo, including the actual essay commit. The config-class placement (`comment-ratio-config.mjs` alongside `quality-gate-steps.mjs`) is equally firm; it directly extends a pattern the repo just finished generalizing (`8e99278`).

Shakiest: the 6-line/3x cutoff in Implementation Decisions — grounded in two measured examples, not a sweep of every comment run in the repo. Widening the test suite in Testing Decisions to run the metric against every `.mjs` file in the tree, not just the handful sampled here, would firm this up before implementation.
