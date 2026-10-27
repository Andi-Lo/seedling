# Correctness axis

Hunt for bugs the diff introduces. Read the spec for what the code is meant to do, then read the changed code against it. Look for:

- **Edge cases** — empty input, one element, the boundary value, a missing optional field, unexpected types or encodings, paths with spaces.
- **Error paths** — a failure that is swallowed, a partial write left behind, a cleanup that never runs, an error message that names the wrong cause.
- **Races and ordering** — two processes on one file, a read-modify-write without a lock, an assumption about which step ran first.
- **Broken invariants** — a property the rest of the code relies on that the change no longer guarantees.

For each suspected bug, write a reproducer: a test in the repo's own test layout and framework that fails on `HEAD` because of the bug. Run it and keep its failing output. Leave the file uncommitted, and name it `*.reproducer.test.*` beside the code it exercises so the caller can find it; `/fix` adopts it as its failing test.

A finding with a failing reproducer is **blocking**: report the test path and the failing assertion. A suspicion you could not reproduce is **advisory**: say what you tried. A reproducer that passes means no bug; delete it and drop the finding.

Report one line per finding.
