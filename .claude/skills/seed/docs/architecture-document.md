# Architecture document

Before reading architecture guidance, resolve `docs.architecture` from `.seed/config.json` if that config exists. An override must be a non-empty string naming a file path relative to the repository root and within it; any directory name or filename is valid. If the configured file is missing or the override is invalid, stop with a configuration error naming the key and path; use the configured path rather than falling back or searching for another file. Without an override, read root `ARCHITECTURE.md` only if it exists; otherwise continue without architecture guidance. Check each optional path separately before issuing a read, listing, or search.

When creating an architecture document, use the configured destination, or root `ARCHITECTURE.md` without an override; a missing destination is expected and may be created with its parent directories. Use this same rule across workflow commands, and pass the resolved path or explicit absence to delegated agents.
