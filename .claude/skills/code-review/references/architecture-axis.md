# Architecture axis

Judge the diff against the structure the repo has written down, in `/codebase-design`'s vocabulary (`skills/codebase-design/SKILL.md`). Read, in this order:

1. **The structural check.** Run `npm run seed:check-structure` and copy its output. Report every unresolved structural warning as **blocking**, its evidence the warning line itself. A warning is resolved only by restructuring or by an exemption with a reason in the check's configuration.
2. **`ARCHITECTURE.md`'s conventions,** if the repo has one: how each area is laid out and when a folder groups by sub-concern. A new file that breaks a stated convention is blocking; quote the convention.
3. **The spec's `## Placement` and `## Seams`.** A file outside the declared area, an export the declared interface doesn't name, or a seam the Seams section doesn't list is blocking; quote the section.
4. **The ledger entries,** in close order: each Issue's `## Built` section plus the later commits carrying its `Ticket:` trailer. Each names the files an Issue created and the convention each follows; a post-close commit's body states what it changed in the same terms. A file whose stated convention doesn't match where it sits, or an entry describing code the diff no longer contains, is advisory; quote the Built line.

Then apply `/codebase-design`'s deletion test to each new module. A shallow module is advisory unless a written convention forbids it.

With no `ARCHITECTURE.md` and no Placement section, say so in the first line of the report and judge only the structural check and the Built sections.

Report one line per finding: the severity, the quoted convention or warning, and the diff hunk it conflicts with.
