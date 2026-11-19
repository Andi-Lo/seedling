## Problem Statement

Agents keep adding comments that the code-comments method forbids, and each one costs a blocking Standards finding in the Batch review.

- **The lesson does not hold.** Consumer `easy-crit`'s lesson 0448a556 warns against it. Its chain holds eight wordings from 2026-11-09 to 2026-11-17 (a7d6f849 → 97345fd2 → 5b39b5df → e68e81a7 → e34e7af1 → 78e226ad → 4074a6ce → 0448a556). Every link changes the wording, so seven sharpenings each answered a miss. Its own count of blocking reviews grew from two to nine over the same days. It was applied 12 times and shown 13 times, and recorded no `wrong` verdict.
- **The pitfall in harness terms.** While building an Issue, the agent adds a comment that restates the line under it, a doc block on a function that is not exported, or a comment that cites an Issue number. These are the restatement, the surface comment on an internal helper, and the Issue reference that [code-comments](../../../.claude/skills/seed/reference/code-comments.md) and the rules file's Writing section already forbid. The Standards axis catches them only at the Batch review, where [review](../../../.claude/skills/seed/reference/review.md) makes every code-comments finding blocking.
- **The text already exists and does not hold.** The always-loaded rules file says "Add a code comment only where the intent is not obvious from the code", implement's build step names code-comments, and the consumer's lesson spells out a reread before `seed.mjs close`. The misses happened anyway.
- **The one guard misses this shape.** The comment-ratio gate blocks only a run of `minRunLines` (6) or more comment lines over shorter code, and only in `.mjs`/`.js` files. A one-line restatement passes it, and a TypeScript, TSX or CSS file is never scored. The ratio gate's own spec put other languages out of scope: "Scoring anything other than `.mjs`/`.js` — `.md` is prose and explicitly excluded; other languages aren't present in this repo today." Consumers now write TypeScript, so this spec reverses that line for the new check only; the ratio gate keeps its two extensions.

The guard covers three of the lesson's shapes. A stated number the diff moved, and a comment naming a later reader, stay with the lesson and the Standards axis (see Out of Scope).

## Solution

A per-edit comment check, alongside the comment-ratio gate, stops an edit that adds a comment of a shape the code-comments method forbids and a scanner can recognise. Its reason names the line and the rule. It scores the comments the edit adds, never those already in the file, and it reads every language whose comments start with `//`, `/*` or `*`. The Issue-number and doc-block rules block. The restatement rule starts as a note the agent sees, and a project turns it into a block once a sweep has measured it.

## Approach

**Recommended:** Extend the `PostToolUse` comment gate in the hook registry with added-comment rules, as a second pure decision function beside `planCommentRatioGate`.
**Why:** The agent sees the result in the same turn it wrote the comment, before the Batch review. The check reuses the registry entry, the config section, and the `SEED_SKIP_COMMENT_GATE` bypass that already exist. The cost is heuristics that will sometimes stop a legitimate comment, so each rule is narrow, and the loosest one only warns by default.

### Alternatives considered

- **A close-time check in the gate** — `seed.mjs close` lists every comment the Issue's diff adds, blocks on the mechanical rules, and prints the rest for a reread, as `check-structure` reads the branch's added files. Trade-off: it sees the whole Issue at once at the cost of a late signal, after the agent has built on the comment, and of a step only `close` runs.
- **Text only** — a line in implement's build step telling the agent to reread every added comment before `close`. Trade-off: no false blocks and no hook work, at the cost of the shape that already failed: the rules file and the consumer's lesson carry this rule today.

A closed Issue, `skills-to-grill/03`, rejected "a git-diff regex pre-filter" that would fire a review on any comment-like line, because "the false-positive surface across arbitrary text files was too wide". This check matches narrower grammars, scores only an allow-list of code extensions, and is measured by a sweep before any loose rule blocks.

## Behaviours

1. An edit made through Write or Edit is blocked when it adds a comment citing this project's own tracker by number: `#12`, `Issue 12` or `ticket 12`, outside backticks and quotes. A `#N` that follows `owner/repo` or sits in a URL passes, so an upstream bug reference stays a legitimate why-comment.
2. An edit that adds a one-line comment with at least two content words, all of them but one found among the identifier words of the code line directly under it, gets a restatement note. For example, `// increment retry count` over `retryCount += 1` gets the note.
3. A project that sets the restatement rule to block in `.seed/config.json` has Behaviour 2's note block the edit instead.
4. An edit to a TypeScript file is blocked when it adds a `/** */` block directly above a declaration without `export`, as a surface comment on an internal helper.
5. A comment that the file held before the edit is never scored, so that touching a file with old comments stops nothing.
6. The check reads `.js`, `.mjs`, `.cjs`, `.jsx`, `.ts`, `.tsx`, `.css` and `.scss` files by default, and a project replaces that list in `.seed/config.json`.
7. The reason names the file, the line, the rule broken, and the code-comments method, and it names `SEED_SKIP_COMMENT_GATE=1` for a comment the maintainer wants kept.
8. `SEED_SKIP_COMMENT_GATE=1` skips this check, as it skips the comment-ratio gate.

## Seams

The `PostToolUse` `Write|Edit` seam in the hook registry, the one every per-edit check uses. The pure decision function is the test seam: it takes the file's path, its content after the edit, the edit's prior text, and the config, and returns a block, a note, or nothing, as `planCommentRatioGate` returns a block or nothing. No new seam.

## Placement

- **Area.** The per-edit hooks of the Seed bundle's hook layer, beside the comment-ratio gate.
- **Interface.** One pure decision function, called from the comment gate's registry entry; a config section of its own in `.seed/config.json`.
- **Conventions it follows.** Dependency-free, line-based hook scripts (ADR 0002); a pure decision function with its unit test beside it, as every edit hook has; a rule carried by text first (ADR 0007), which the rules file's Writing section and code-comments already are. The check gets its row in the hooks table of `quality-gate-hooks.md` and its config keys in that doc's config list.

## Implementation Decisions

- **Which comments the edit adds.** For Edit, the comment lines in `new_string` that `old_string` lacks, read in-process. For Write, the comment lines in the content that the file's prior text lacks, and every comment line for a new file. The prior text comes from the hook payload where the Host carries the original file, else from `git show HEAD:<path>`: one git subprocess per Write to a scored file. That breaks the ratio gate spec's in-process requirement for Write alone, and the Issue measures its cost.
- **Identifier words.** An identifier splits at camelCase, PascalCase, `_` and `-` boundaries and lowercases. Content words are the comment's words after dropping a short list of stop words (`the`, `a`, `an`, `to`, `of`, `and`, `or`, `is`, `if`, `for`). One content word may fall outside the identifier words, which lets a leading verb such as "increment" or "check" through, so the rule catches "verb + the line's names". It still misses a restatement with two or more words outside the line's names.
- **The note.** It reaches the agent as non-blocking hook context, the channel a `PostToolUse` hook uses to inform without blocking.
- **Declarations for Behaviour 4.** `function`, `const`/`let` bound to an arrow or function expression, `class`, `interface` and `type`, at any indentation; a class member with `private` or `#`.
- **Config.** A `comments` section in `.seed/config.json` holds `extensions` and the restatement rule's `note` or `block` setting. `commentRatio` keeps its keys and its two extensions.
- **Hook-less Hosts.** They keep the text rule; the check only makes the rule cheaper to obey where hooks run (ADR 0007).

## Testing Decisions

- A unit test of the decision function, beside `comment-ratio.test.mjs`, in its style: one case per Behaviour, `// increment retry count` over `retryCount += 1` among them. Pass cases cover an upstream reference such as `anthropics/claude-code#77078`, a format quoted in backticks (`` `#01` ``), a why-comment with two or more words outside its line's identifiers, an exported function's doc block, a doc block in a `.js` file, and a pre-existing restatement.
- A sweep of the rules over seedling's own source, run once while building. It reports every comment that would have stopped, per rule, and the Issue records the counts and any exemption the sweep forces. One known false block it counts is an upstream bug cited in prose, such as "works around Node issue 12345", which Behaviour 1 still matches.
- The registry entry's wiring is covered by the dispatch integration test that already drives the comment-ratio gate.

## Out of Scope

- **A comment that states a number the diff moved.** The consumer's lesson names it, but a scanner cannot tell a stale number from a current one without the rule the number belongs to. It stays with the Standards axis and the lesson.
- **A comment that names a later reader or a later Issue's work** ("a later Issue adds…"). Recognising it needs judgement, not a word list.
- **Widening the comment-ratio gate's extensions.** It scores the whole file, so a wider list would block later edits to files whose old comments fail the ratio. That needs its own sweep and Issue.
- **Writing in a consumer.** Seedling writes only paths it owns (ADR 0010). Once `easy-crit` syncs the release that ships the check, it supersedes 0448a556 with a narrower lesson covering the shapes the guard misses: the moved number, the later-reader comment, and a restatement the note lets through.
- **Markdown and other prose files.** These stay unscored, as the comment-ratio gate leaves them.

## Open Questions

- **Is Behaviour 4 right for TypeScript only?** Recommended default: yes. In a `.js` file, a doc block on an internal helper can carry types that `checkJs` reads, so the doc block does work there that the code cannot. This needs a human because seedling's own `.mjs` style decides it.
- **Should a single comment be keepable without the session-wide bypass?** Recommended default: no marker. `SEED_SKIP_COMMENT_GATE=1` is the one bypass the comment-ratio gate has, and a per-comment marker would itself be a comment that says nothing about the code. This needs a human because it trades a blunt bypass against clutter in the code.

## Further Notes

Firmest: the evidence, since the chain's eight wordings and nine blocking reviews are in the consumer's log as the candidates file records it, and the placement beside the comment-ratio gate, which has a working precedent.

Shakiest: the restatement heuristic's word rules, which no sweep has measured yet. They start as a note for that reason. Also shaky: Behaviour 4's declaration grammar on a line-based scanner.

## Decided without you

- **Spec tier, not a ticket under `comment-ratio-gate`.** That Feature's spec rules out other languages, and its Approach is the ratio metric alone. The new rules are a separate Feature that reverses that one line of its Out of Scope for itself.
- **Three rules, not the lesson's six shapes.** Only the Issue-number citation, the one-line restatement, and the TypeScript doc block on an internal helper can be recognised by a line scanner. The rest stay with the lesson and the Standards axis, so the lesson is narrowed, not retired.
- **Per edit, not at close.** An agent repeats a pattern across an Issue. Stopping the first comment stops the next nine.
- **The restatement rule warns first.** Its grammar is the loosest of the three and unmeasured; a project promotes it to a block after the sweep.

## Skeptic

### First reply: revise

1. **Behaviour 2's example did not fire under its own rule** (blocking). "increment" is in no identifier, so the "all words" rule passed `// increment retry count`. **Fix:** one content word may fall outside the identifier words, the example is a unit test, and Implementation Decisions states what the rule still misses. Changed: Behaviour 2, Identifier words, Testing Decisions.
2. **Behaviour 1 blocked legitimate upstream references** (blocking). It would block `anthropics/claude-code#77078` in the gate's step executor, and quoted `#01`/`#03` format examples in the tracker and the UI. **Fix:** only bare tracker references outside backticks and quotes, with `owner/repo#N` and URLs passing; both are pass cases. Changed: Behaviour 1, Testing Decisions.
3. **Widening the ratio gate's extensions contradicted Behaviour 4's purpose** (blocking), because that gate scores the whole file. **Fix:** dropped; the new check gets its own `comments` config section, and the widening moves to Out of Scope. Changed: Problem Statement, Behaviours, Placement, Config, Out of Scope.
4. **Tombstoning the lesson dropped shapes the guard misses** (blocking). **Fix:** easy-crit supersedes 0448a556 with a narrower lesson, and Decided without you says the lesson is narrowed. Changed: Problem Statement, Out of Scope, Decided without you.
5. **A subprocess per Write, and no per-comment keep** (advisory). **Fix:** the prior text comes from the payload where the Host carries it, else `git show`; the spec names the cost and the broken in-process requirement. The per-comment keep is an Open Question; Behaviour 7 names the bypass that exists.
6. **A closed Issue rejected a comment-line regex** (advisory). **Fix:** cited and answered under Approach.
7. **Ship the exact rules first** (advisory). **Fix:** the restatement rule is a note by default and blocks only where a project sets it; its Open Question is resolved. Changed: Solution, Behaviours 2–3, Decided without you.
8. **Missing documentation entry** (advisory). **Fix:** Placement names the `quality-gate-hooks.md` row and config keys.

### Second reply: approve

All eight objections settled; none held back against unchanged text. The skeptic confirmed that the note's channel exists: the hook dispatcher merges `additionalContext`, and the registry already emits it.

- **A. A pass case contradicted the revised restatement rule** (advisory). A why-comment with only one word outside its line's names gets the note. **Applied:** the pass case now has two or more words outside. Changed: Testing Decisions.
- **B. An upstream bug cited in prose is still blocked** (advisory), for example "works around Node issue 12345". **Applied:** the sweep counts it as a known false block. Changed: Testing Decisions.
