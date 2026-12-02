# Architecture axis

Judge the diff against the structure the repo has written down, in [codebase-design](codebase-design.md)'s vocabulary. Resolve every architecture source per [Architecture sources](../docs/architecture-document.md), the touched folders being the folders of the diff's changed paths. Your diff, commit list and ledger are those of the Architecture range ([review](review.md#3-identify-the-spec-source)): over an Effort, its whole history from the parent of its first `Ticket:` commit. Read, in this order:

1. **The architecture document's conventions,** if the repo has one: how each area is laid out and when a folder groups by sub-concern. A new file that breaks a stated convention is blocking; quote the convention.
2. **The ADRs** in the resolved ADR directory that touch the diff's area. A change that breaks a decision is blocking; quote the line of the ADR that states its decision.
3. **The nested instruction files** of the touched folders and their ancestors: each `AGENTS.md` and `CLAUDE.md`. A change that breaks a rule stated there is blocking; quote the rule.
4. **The spec's `## Placement` and `## Seams`.** A file outside the declared area, an export the declared interface doesn't name, or a seam the Seams section doesn't list is blocking; quote the section.
5. **The ledger entries** of the Architecture range from [review](review.md#3-identify-the-spec-source)'s step 3, in close order. Each Issue's `## Built` section names the files it created and the convention each follows; a post-close commit's body states what it changed in the same terms. A file whose stated convention doesn't match where it sits, or an entry describing code the diff no longer contains, is advisory; quote the Built line.

Then apply [codebase-design](codebase-design.md)'s deletion test to each new module: over an Effort's range, every module the Effort created, whichever Batch built it. A shallow module is advisory unless a written convention forbids it.

With no architecture document, no ADR, no nested instruction file, and no Placement section, say so in the first line of the report and judge only the Built sections.

Report one line per finding: the severity, the quoted convention, decision, rule, or Built line, and the diff hunk it conflicts with.
