---
Title: Projects with diagnostics on record seedling failures as harness reports
Status: ready-for-agent
Blocked by: none
---

## What to build

A seedling defect that surfaces in a consumer repo never reaches seedling. The consumer's agent
works around it, and a `/seed fix` or `new-issue` there lands in the consumer's own tracker, where
the bundle cannot be changed because `sync` overwrites it. Sync only ever flows from seedling into
the consumer, and the harness works offline with no online tracker. Harness reports give the
defect a home in the consumer repo that the maintainer collects by hand.

The slice: an opt-in switch, automatic capture of harness failures, the report file, and `sync`
listing open reports at upgrade.

**Opt-in per project.** `.seed/config.json` gains `"diagnostics": { "harnessReports": true }`. A
missing key or `false` means off, and off changes nothing: no report directory, no new output, no
new files. The project sets the key by hand. `sync` never writes it, because `config.json` is
consumer-owned and sync creates it once and leaves it alone. A per-run `sync` flag was rejected:
the hooks and the gate call `seed.mjs` themselves, so only a stored setting reaches them.

**What counts as a harness failure.** A failure the harness did not mean to produce:

- an uncaught exception or unhandled rejection inside any `seed.mjs` command, caught once at the
  dispatcher, so hooks and the gate are covered too;
- `seed.mjs close` failing partway through its git step, the state where it already prints "the
  ticket is set to `<status>` on disk, but the commit above is incomplete".

A deliberate refusal is not a failure: `close` refusing unticked criteria, a red gate, a
validation error, a foreign claim. Those exit non-zero by design and write no report.

**The report.** One markdown file per distinct failure under `.seed/harness-reports/`, committed
with the project so it travels to every clone. It holds the bundle version from the bundle's
`VERSION` file, the command and its arguments, the error message and stack, the time, and the
platform and Node version. The version is what lets the maintainer tell, at triage, whether a
later release already fixed it.

A failing hook runs on every tool call, so the same failure repeats many times a session. The
same command, error message and bundle version form one report, not one per occurrence; a
repeat updates the existing report's last-seen time and count.

A report is committed, so it passes the memory log's credential guardrail before it is written.
A hit writes the report with the matching text replaced and names the detector that fired.

Capture never changes the failure it records: the original error, stderr and exit code reach the
caller exactly as without diagnostics, and a report that cannot be written is dropped silently.
A hook's exit code decides whether Claude Code blocks, so this matters most there.

**Sync lists open reports.** When the target project holds reports, `sync` ends its output with
their count and paths, so the maintainer sees them at the moment they upgrade seedling. Sync only
reads the directory; triage happens in a seedling session pointed at the consumer's folder on
disk, and the maintainer deletes a report there once it is filed.

**The Lesson sweep's harness-report route.** `agent-memory/24` gives `/seed implement` a Lesson
sweep that routes each lesson-worthy Trackback to memory, `CONTEXT.md` or an ADR, or a suggested
Issue. Shipped text names only mechanisms that exist (ADR 0005), so 24 left this route to
whichever Issue landed second: with diagnostics on, the sweep also offers a harness report for a
Trackback that seedling itself caused, such as workflow text that sent the agent wrong.

**Out of scope.** Agent-written reports outside the Lesson sweep.

## Acceptance criteria

- [ ] With `diagnostics.harnessReports` missing or `false`, every `seed.mjs` command, hook and the gate behave exactly as today and nothing is written under `.seed/harness-reports/`.
- [ ] With it `true`, an uncaught error in any `seed.mjs` command writes a report holding the bundle version, command and arguments, error message and stack, time, platform and Node version.
- [ ] With it `true`, a `close` that fails partway through its git step writes a report.
- [ ] A deliberate refusal (unticked criteria, red gate, validation error, foreign claim) writes no report.
- [ ] A repeat of the same command, error message and bundle version updates one report's count and last-seen time instead of adding a file.
- [ ] Report text passes the credential guardrail; a hit replaces the matching text and the report names the detector.
- [ ] The failing command's stderr and exit code are unchanged with diagnostics on, including when the report cannot be written.
- [ ] `sync` lists the count and paths of open reports in the target project, and prints nothing extra when there are none.
- [ ] With `diagnostics.harnessReports` on, `/seed implement`'s Lesson sweep offers a harness-report route for a Trackback seedling caused; with it off, the sweep names no such route.
- [ ] The README's project-settings section and a harness doc name the `diagnostics.harnessReports` key, what it captures, and how reports reach seedling.
