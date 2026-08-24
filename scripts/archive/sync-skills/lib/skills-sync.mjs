import { readdirSync, lstatSync, existsSync, symlinkSync, rmSync } from 'node:fs';
import path from 'node:path';
import os from 'node:os';

export function defaultSourceDir(env = process.env) {
  return env.SKILLS_SOURCE_DIR ?? path.join(os.homedir(), '.agents', 'skills');
}

export function defaultTargetDir(env = process.env) {
  return env.SKILLS_TARGET_DIR ?? path.join(os.homedir(), '.claude', 'skills');
}

function listDirNames(dir) {
  return readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();
}

/**
 * Classifies an entry that readdirSync already confirmed exists in the target directory
 * as a live link, a dangling link, or a real (non-linked) directory.
 */
function classifyTargetEntry(targetPath) {
  const stat = lstatSync(targetPath);
  if (stat.isSymbolicLink()) {
    return existsSync(targetPath) ? 'linked' : 'dangling';
  }
  return 'occupied';
}

/**
 * Pure planning step: given the skill names available in the source directory and the
 * names already present in the target directory (with a classifier telling us what each
 * target entry is), decide what to create, what's already fine, and what needs a human.
 */
export function planSync(sourceNames, targetNames, classify) {
  const plan = { toCreate: [], linked: [], dangling: [], occupied: [] };
  for (const name of sourceNames) {
    if (!targetNames.includes(name)) {
      plan.toCreate.push(name);
      continue;
    }
    const status = classify(name);
    if (status === 'linked') plan.linked.push(name);
    else if (status === 'dangling') plan.dangling.push(name);
    else plan.occupied.push(name);
  }

  const extraDangling = targetNames
    .filter((name) => !sourceNames.includes(name))
    .filter((name) => classify(name) === 'dangling');

  return { ...plan, dangling: [...plan.dangling, ...extraDangling] };
}

export function syncSkills({
  sourceDir = defaultSourceDir(),
  targetDir = defaultTargetDir(),
  prune = false,
  dryRun = false,
} = {}) {
  if (!existsSync(sourceDir)) {
    throw new Error(`Skills source directory does not exist: ${sourceDir}`);
  }
  if (!existsSync(targetDir)) {
    throw new Error(`Skills target directory does not exist: ${targetDir}`);
  }

  const sourceNames = listDirNames(sourceDir);
  const targetNames = readdirSync(targetDir);

  const classify = (name) => classifyTargetEntry(path.join(targetDir, name));
  const plan = planSync(sourceNames, targetNames, classify);

  if (dryRun) {
    return plan;
  }

  if (prune) {
    for (const name of plan.dangling) {
      rmSync(path.join(targetDir, name), { force: true });
    }
  }

  for (const name of plan.toCreate) {
    symlinkSync(path.join(sourceDir, name), path.join(targetDir, name), 'junction');
  }

  return plan;
}
