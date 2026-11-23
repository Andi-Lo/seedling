# Architecture sources

A project writes its architecture down in four places: the architecture document, the ADR directory, nested instruction files, and `CONTEXT.md`. Resolve each by its rule below before reading architecture guidance, and use the same rules across workflow commands. Check each optional path separately before issuing a read, listing, or search. Pass each source's resolved path or explicit absence to delegated agents; a delegate whose touched folders are not yet known resolves the nested instruction files itself.

## The architecture document

Before reading the document, resolve `docs.architecture` from `.seed/config.json` if that config exists. An override must be a non-empty string naming a file path relative to the repository root and within it; any directory name or filename is valid. If the configured file is missing or the override is invalid, stop with a configuration error naming the key and path; use the configured path rather than falling back or searching for another file. Without an override, read root `ARCHITECTURE.md` only if it exists; otherwise continue without architecture guidance.

When creating an architecture document, use the configured destination, or root `ARCHITECTURE.md` without an override; a missing destination is expected and may be created with its parent directories.

## The ADR directory

Resolve `docs.adr` from `.seed/config.json` if that config exists. An override must be a non-empty string naming a directory path relative to the repository root and within it. If the configured directory is missing or the override is invalid, stop with a configuration error naming the key and path; use the configured path rather than falling back or searching for another directory. Without an override, read the default `docs/adr/` only if it exists; otherwise continue without ADRs.

When writing the first ADR, create the configured directory, or the default `docs/adr/` without an override.

The key names the system-wide directory. A multi-context repo keeps each context's own decisions in `src/<context>/docs/adr/`, laid out in [domain](domain.md).

## Nested instruction files

An `AGENTS.md` or `CLAUDE.md` holds rules for its folder and every folder below it. The touched folders are the folders that hold a diff's changed paths, or the folders a task writes in. Read each such file in a touched folder or any of its ancestors up to the repository root. `git ls-files '*AGENTS.md' '*CLAUDE.md'` lists the candidates; keep the files named exactly `AGENTS.md` or `CLAUDE.md`. A deeper file's rule narrows a shallower one's for its own folder.

## CONTEXT.md

Read root `CONTEXT.md` for domain terms, or `CONTEXT-MAP.md` and the per-context `CONTEXT.md` files it points at ([domain](domain.md)). A missing file is normal.
