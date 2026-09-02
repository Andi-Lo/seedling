---
Title: Ownership classes in the manifest, enforced by coverage
Status: ready-for-agent
Blocked by: none
---

## What to build

Every path the manifest ships carries exactly one **Ownership class** — `harness`, `config`, `merge`, or `package` — and the build refuses to ship a path with none. This ticket is the prefactor the rest of the feature reads policy from: apply's behaviour does not change yet, but from here on the manifest says whose file each shipped path is instead of apply guessing from a checksum alone.

Concretely:

- The manifest gains the class per shipped path. The `stub` tier collapses into `config`: a stub is a `config` file whose content lives in the manifest rather than in a source file. `package.json` is the one `package`-class path; the hook wiring, `.gitignore`, and `.prettierignore` are `merge`; the lint and Prettier configs, `.nvmrc`, `.env.example`, `.gitattributes`, `launch.json`, `CONTEXT.md`, the gate steps module, the memory state marker, the tracker UI's `data.json`, and `CLAUDE.md` are `config`; everything else that ships — hooks, tracker scripts and UI, the shipped `scripts/`, `docs/agents/`, the workflow tutorial, the whole Skill set — is `harness`.
- The manifest coverage test that already fails the build on an unlisted file under a monitored directory also fails on a listed file with no class, or with more than one.
- The build seam exposes the class for a shipped path so later tickets (apply, formatter ignores, tests-out) read one source of truth.
- `CONTEXT.md` gains the three glossary terms the spec names: **Ownership class**, **Collision**, **Base**.

Apply's output, the plan shape, and every existing apply test stay as they are.

## Acceptance criteria

- [ ] Every path in the manifest's shipped set resolves to exactly one of `harness`, `config`, `merge`, `package`, and a test asserts it over the real manifest
- [ ] Removing the class from any shipped path, or giving it two, fails the coverage test with a message naming the path
- [ ] The former `stub` entries ship byte-identically to before, now as `config`-class paths with manifest-held content (the memory-marker parity test still passes)
- [ ] `CONTEXT.md` defines Ownership class, Collision, and Base, with an _Avoid_ line each where a competing term was in use
- [ ] `npm run test:scripts` passes with no change to apply's behaviour or report
