---
Title: Seedling's instructions move to a rules file and CLAUDE.md becomes the consumer's
Status: ready-for-agent
Blocked by: 03
---

## What to build

Seedling stops needing to write to a consumer's `CLAUDE.md` after the first apply. The content that is today the whole of the shipped `CLAUDE.md` — the agent-skills sections, the pipeline, the findings rule, the quality-gate statement — becomes a `harness`-class file under the project rules directory Claude Code loads at launch alongside `CLAUDE.md`, with no `paths:` scope so it applies to every session. The shipped `CLAUDE.md` becomes a `config`-class stub: a short header inviting the consumer's own instructions and one sentence naming where the harness's live.

Seedling's own checkout adopts the same shape — its instructions in the rules file, its `CLAUDE.md` the stub — so the mirror check and the real-tree apply test exercise the layout before a consumer does, and a broken rules file fails here first.

Apply detects the legacy case — a consumer `CLAUDE.md` that still contains seedling's section headings verbatim from an earlier release — and prints a hint naming `seedling migrate claude-md` (ticket 11), since Claude would otherwise read the same instruction twice. The hint only; apply never rewrites a config-class file.

Rules files without `paths:` load at launch with the same priority as the project `CLAUDE.md` (verified against the current Claude Code docs while writing the spec). The considered alternative, an `@import` line in `CLAUDE.md`, was rejected because apply would then own one line inside a config-class file — the exact overlap this feature exists to remove.

## Acceptance criteria

- [ ] A real build ships the rules file as harness-class and `CLAUDE.md` as config-class stub content, and the real-tree apply test asserts both land in the target
- [ ] Seedling's own `CLAUDE.md` is the same stub shape the manifest ships, and its own rules file carries the instructions; a session in this repo still receives them (verified live once, noted in the ticket's comments)
- [ ] The rules file's text equals what the shipped `CLAUDE.md` said before, section for section, minus nothing a consumer relied on — the manifest-doc-parity test that asserts the manifest rule is stated in `docs/agents/writing.md` still passes
- [ ] Apply against a target whose `CLAUDE.md` contains seedling's section headings prints one hint line naming `seedling migrate claude-md` and does not modify the file
- [ ] Apply against a target whose `CLAUDE.md` is the consumer's own content, or the new stub, prints no hint
- [ ] The Skill-set contract check and every doc link that pointed at a `CLAUDE.md` section resolve against the rules file instead
