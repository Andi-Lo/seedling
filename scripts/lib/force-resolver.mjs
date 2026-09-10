/**
 * Builds the resolver `seedling apply --force` hands to `applyDist` (see its Resolver
 * typedef in scripts/lib/dist-apply.mjs). `paths` is the CLI's `--force <path…>` argument
 * list — empty for a bare `--force`. Bare `--force` overwrites every `conflict` and
 * `collision` and leaves every `kept` config file untouched; naming paths narrows the
 * overwrite set to exactly those (a named `kept` file included, since naming it is the
 * only way `--force` ever touches one) and keeps everything else, `kept` or not.
 *
 * `unresolvedPaths` should include the plan's `orphaned` list alongside `conflict`/
 * `collision`/`kept`, purely so a named orphaned path passes this validation — an orphaned
 * path is never fed through the resolver returned here (retirement has no incoming content
 * to write, so `applyDist`'s `forcePaths` deletes it directly instead); this function only
 * needs to not reject the name.
 *
 * Throws before returning a resolver if any named path isn't in `unresolvedPaths` — the
 * caller runs this against an already-computed plan and reports the error without ever
 * invoking `applyDist`, so a typo in a `--force <path>` argument changes nothing.
 */
export function createForceResolver(paths, unresolvedPaths) {
  if (paths.length > 0) {
    const unresolved = new Set(unresolvedPaths);
    const unknown = paths.filter((filePath) => !unresolved.has(filePath));
    if (unknown.length > 0) {
      throw new Error(
        `--force ${unknown.join(', ')}: not a conflict, collision, kept, or orphaned file — nothing changed`,
      );
    }
  }

  const named = new Set(paths);
  return ({ path: filePath, outcome }) => {
    if (paths.length === 0) return outcome === 'kept' ? 'keep' : 'overwrite';
    return named.has(filePath) ? 'overwrite' : 'keep';
  };
}
