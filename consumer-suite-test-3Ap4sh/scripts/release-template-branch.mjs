/**
 * Release-process script: rebuilds the local `template` branch so its content matches a
 * fresh `dist/` build exactly (the same four-tier manifest that `npx seedling apply` ships).
 *
 * This is deliberately NOT a pure/impure function pair like scripts/lib/dist-build.mjs and
 * scripts/lib/dist-apply.mjs — it's a release-process action (see .seed/issues/dist-distribution/spec.md,
 * "Testing Decisions"), so it isn't unit tested. Verify manually: run it, then diff the
 * `template` branch's tree against `dist/`.
 *
 * What it does:
 *   1. Runs a fresh `buildDist()` to (re)populate `dist/`.
 *   2. Checks out (or creates) the `template` branch into a scratch git worktree.
 *   3. Replaces that worktree's content with `dist/`'s content exactly (removes anything
 *      not in `dist/`, adds/updates everything that is).
 *   4. Commits the result to the local `template` branch.
 *
 * What it deliberately does NOT do:
 *   - It never runs `git push`. Publishing the branch is a separate, explicit step for a
 *     human to run: `git push origin template`.
 *   - It never touches GitHub repo settings. Pointing "Use this template" at the `template`
 *     branch is a one-time manual step in GitHub's UI (repo Settings -> General -> Template
 *     repository, or the branch picker next to the "Use this template" button) — not
 *     something this script can or should automate.
 *
 * Usage: npm run release:template-branch
 */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, readdirSync, cpSync } from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { buildDist } from './lib/dist-build.mjs';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const distDir = path.join(repoRoot, 'dist');
const branch = 'template';

function git(args, opts = {}) {
  return execFileSync('git', args, { cwd: repoRoot, encoding: 'utf8', ...opts });
}

function gitIn(cwd, args) {
  return execFileSync('git', args, { cwd, encoding: 'utf8' });
}

function branchExists(name) {
  try {
    git(['rev-parse', '--verify', '--quiet', `refs/heads/${name}`]);
    return true;
  } catch {
    return false;
  }
}

function clearWorkingTree(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === '.git') continue;
    rmSync(path.join(dir, entry.name), { recursive: true, force: true });
  }
}

function main() {
  console.log('Building dist/ from the current source tree...');
  buildDist({ sourceDir: repoRoot, outDir: distDir });

  const scratchDir = mkdtempSync(path.join(os.tmpdir(), 'seedling-template-'));
  rmSync(scratchDir, { recursive: true, force: true });

  try {
    if (branchExists(branch)) {
      console.log(`Checking out existing '${branch}' branch into a scratch worktree...`);
      git(['worktree', 'add', scratchDir, branch]);
    } else {
      console.log(`No '${branch}' branch yet — creating it as an orphan branch...`);
      git(['worktree', 'add', '--detach', scratchDir]);
      gitIn(scratchDir, ['checkout', '--orphan', branch]);
    }

    console.log("Replacing the worktree's content with dist/'s content...");
    clearWorkingTree(scratchDir);
    cpSync(distDir, scratchDir, { recursive: true });

    gitIn(scratchDir, ['add', '-A']);

    const status = gitIn(scratchDir, ['status', '--porcelain']);
    if (!status.trim()) {
      console.log(`'${branch}' branch already matches dist/ — nothing to commit.`);
    } else {
      gitIn(scratchDir, ['commit', '-m', 'Rebuild template branch from dist/']);
      console.log(`Committed a fresh '${branch}' branch matching dist/.`);
    }
  } finally {
    console.log('Cleaning up the scratch worktree...');
    git(['worktree', 'remove', '--force', scratchDir]);
  }

  console.log('');
  console.log('Done. Next steps (not performed by this script):');
  console.log(`  1. Review the '${branch}' branch, then run: git push origin ${branch}`);
  console.log(
    '  2. One-time manual step in the GitHub UI: mark this repo as a template ' +
      '(Settings -> General -> "Template repository"), and point the "Use this template" ' +
      `clone source at the '${branch}' branch, using the branch dropdown GitHub shows next ` +
      'to the "Use this template" button (or by making it the default branch, if that ' +
      "dropdown isn't available). This script never changes GitHub settings itself.",
  );
}

main();
