---
Title: New consumers' default quality-gate-steps.mjs wires test:scripts to a frozen dependency check, not their own vendored tests
Status: claimed
Blocked by: none
---

## What to build

`.claude/hooks/lib/quality-gate-steps.mjs` ships `config`-classed (`CONFIG_OVERRIDES` in
`scripts/lib/dist-manifest.mjs`) — written once for a new consumer, never touched again on a
later `apply`. Its content is this repo's own dev-time `GATE_STEPS`, including
`{ name: 'test:scripts', command: 'npm run test:scripts' }`. That entry means "test this repo's
own live source" here (`test:scripts` globs `scripts/lib`, `.seed/scripts/lib`, `.seed/ui`,
`.claude/hooks/lib`, all files a consumer edits and this repo edits too). Once
`MANIFEST.consumerScripts`' rename (`{ from: 'test:scripts:consumer', as: 'test:scripts' }`)
takes effect in a freshly-scaffolded consumer's `package.json`, the same `npm run test:scripts`
instead runs `run-consumer-tests.mjs`, which resolves `packageRoot` to wherever that script itself
lives — `node_modules/seedling` once installed — and tests **that installed copy's** bundled
suite, a frozen dependency that only changes via `npm install`/`seed:update`. Nothing in the
template or its own guidance comment (which only talks about adding a typecheck/packages step)
warns a new consumer that `test:scripts` silently flipped meaning, and nothing in the default
`GATE_STEPS` ever points at test files a consumer adds themselves under `scripts/lib`,
`.seed/scripts/lib`, `.seed/ui`, or `.claude/hooks/lib` -- every one of those globs starts empty
in a fresh scaffold (`MANIFEST.copy` never ships a `*.test.mjs` file at all, `.claude/hooks/lib`
included -- `MONITORED_DIRECTORIES` only enforces that every file under it is classified, not
that it ships).

Found via a consumer repo's own investigation, independently reaching the same diagnosis
`run-consumer-tests.mjs`'s own comment already states outright ("the harness suite running from
the installed package's own tree, not from files copied into the consumer's tree") — every future
consumer will rediscover this the same way unless the default template stops shipping it silently.

This is a different problem from harness-hardening/47, not a duplicate: 47 is about skipping a
step when nothing changed, which only makes sense for a step that tests something that _can_
change turn to turn. A frozen-dependency integrity check can't change between `seed:update` runs
regardless of what this turn touched, so 47's skip-when-unchanged mechanism doesn't transfer here
— the fix is scoping what gets tested and when, not caching whether it needs to be.

Two things to weigh, not decide here:

- Renaming `test:scripts`'s consumer-facing meaning is a compatibility question for every
  already-scaffolded consumer (including any repo that already documented "npm run test:scripts
  checks seedling's own integrity" for itself) — this ticket only needs to stop the pattern for
  _new_ consumers going forward, not migrate existing ones.
- A brand-new consumer's own `scripts/lib/*.test.mjs`/`.seed/scripts/lib/*.test.mjs`/`.seed/ui/*.test.mjs`/
  `.claude/hooks/lib/*.test.mjs` globs all start empty (no `*.test.mjs` ships to any consumer,
  `.claude/hooks/lib` included) -- whatever step composition is chosen needs to not crash
  `node --test` on a glob that matches nothing.

## Acceptance criteria

- [x] A freshly-scaffolded consumer's default `GATE_STEPS` includes a step that runs the
      consumer's own test files under `scripts/lib`/`.seed/scripts/lib`/`.seed/ui`/
      `.claude/hooks/lib` as they add them (every glob starts empty in a fresh scaffold), not
      just the installed package's copy
- [x] The frozen-dependency integrity check (what `run-consumer-tests.mjs` does today) still runs
      somewhere appropriate to its actual cadence — `seed:update`, install time, or CI — and that
      location is documented
- [x] The default template's own guidance comment states plainly, at the point a consumer would
      read it, which of its steps test their code versus verify the installed dependency
- [x] `docs/agents/quality-gate-hooks.md` (or wherever this repo's consumer-facing docs equivalent
      lives) reflects the new default composition
- [x] `npm run format`, `npm run lint`, and `npm run test:scripts` all pass
