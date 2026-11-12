# Correctness axis

Read the spec and the Issues for what the code is meant to do, then read the changed code against them. Report, quoting the requirement for each:

- requirements the spec or an Issue asked for that are missing or partial;
- behaviour in the diff nobody asked for;
- requirements that look implemented but wrong.

Then hunt for bugs the diff introduces. Look for:

- **Edge cases** — empty input, one element, the boundary value, a missing optional field, unexpected types or encodings, paths with spaces.
- **Error paths** — a failure that is swallowed, a partial write left behind, a cleanup that never runs, an error message that names the wrong cause.
- **Races and ordering** — two processes on one file, a read-modify-write without a lock, an assumption about which step ran first.
- **Broken invariants** — a property the rest of the code relies on that the change no longer guarantees.

Write no files: the working tree belongs to the repo's gate while the review runs. For each suspected bug, propose a reproducer: a test in the repo's own test layout and framework that should fail on `HEAD` because of the bug. Under the finding's line, add a fenced block holding the path of the existing test file it belongs in (the one for the entry point it exercises), the test source, and the failure you expect it to show. That finding is a **blocking candidate**; `/seed fix` adds the test to that file and runs it ([Verdicts](review.md#verdicts)).

A suspicion you cannot express as a test is **advisory**: say what you tried.

Report one line per finding.
