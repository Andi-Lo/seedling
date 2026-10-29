// Proves the package passes its own consumer suite from a directory that is not seedling's
// checkout (no `.git`), the way an installed node_modules/seedling does. `npm run
// test:scripts:installed` and `npm run release` run it; `npm run test:scripts` does not, since it
// re-runs the whole consumer suite and takes about as long as everything else together.
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import path from 'node:path';
import { copyTree } from './dist-build.mjs';

// The copy lives in this repo's own node_modules so that resolving prettier and eslint by walking
// up parent directories lands on an installed node_modules, as it does from a consumer's real
// node_modules/seedling, and so repo-wide walks in parallel tests never see it. cwd stays the
// repo root: the property proven is that the package needs no `.git`, not that nothing around
// it has one.
export function runInstalledPackageCheck(repoRoot, { stdio = 'inherit' } = {}) {
  const nodeModules = path.join(repoRoot, 'node_modules');
  mkdirSync(nodeModules, { recursive: true });
  const packageDir = mkdtempSync(path.join(nodeModules, '.consumer-suite-test-'));
  try {
    for (const dir of ['scripts', '.claude/skills/seed']) {
      copyTree(path.join(repoRoot, dir), path.join(packageDir, dir));
    }

    // A spawned `node --test` child that inherits NODE_TEST_CONTEXT reports over an internal IPC
    // protocol instead of behaving like a top-level run; stripping it exercises the real CLI path.
    const env = { ...process.env };
    delete env.NODE_TEST_CONTEXT;

    const result = spawnSync(
      process.execPath,
      [path.join(packageDir, 'scripts', 'run-consumer-tests.mjs')],
      { cwd: repoRoot, env, stdio },
    );
    if (result.error) throw result.error;
    return result.status ?? 1;
  } finally {
    rmSync(packageDir, { recursive: true, force: true });
  }
}
