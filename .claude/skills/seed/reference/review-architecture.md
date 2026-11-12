# Architecture axis

Judge the diff against the structure the repo has written down, in [codebase-design](codebase-design.md)'s vocabulary. Read, in this order:

1. **The architecture document's conventions,** if the repo has one: how each area is laid out and when a folder groups by sub-concern. A new file that breaks a stated convention is blocking; quote the convention.
2. **The spec's `## Placement` and `## Seams`.** A file outside the declared area, an export the declared interface doesn't name, or a seam the Seams section doesn't list is blocking; quote the section.
3. **The ledger entries** from [review](review.md#3-identify-the-spec-source)'s step 3, in close order. Each Issue's `## Built` section names the files it created and the convention each follows; a post-close commit's body states what it changed in the same terms. A file whose stated convention doesn't match where it sits, or an entry describing code the diff no longer contains, is advisory; quote the Built line.

Then apply [codebase-design](codebase-design.md)'s deletion test to each new module. A shallow module is advisory unless a written convention forbids it.

With no architecture document and no Placement section, say so in the first line of the report and judge only the Built sections.

Report one line per finding: the severity, the quoted convention or Built line, and the diff hunk it conflicts with.
