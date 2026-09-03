#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { applyFromSource, diffAgainstShipped, CONFLICT_DIR } from '../scripts/lib/dist-apply.mjs';

const packageRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/**
 * Reads the git ref pinned in the consumer's own `"seedling": "github:<owner>/seedling#<ref>"`
 * dependency entry. Deliberately doesn't shell out to `git` inside the installed package —
 * npm strips `.git` from a git dependency's installed tree, so there's nothing to describe.
 */
function resolveRef(targetDir) {
  try {
    const pkg = JSON.parse(readFileSync(path.join(targetDir, 'package.json'), 'utf8'));
    const spec = pkg.dependencies?.seedling ?? pkg.devDependencies?.seedling;
    const hashIndex = spec?.lastIndexOf('#') ?? -1;
    if (hashIndex !== -1) return spec.slice(hashIndex + 1);
  } catch {
    // fall through to 'unknown'
  }
  return 'unknown';
}

// One line per file, first token from the fixed report vocabulary (see
// .seed/issues/apply-ownership/spec.md) so a Skill reading a consumer's report can act
// on it without parsing prose. Each entry names the plan field it reads and, where the
// outcome needs one, a note carrying its next action — new outcomes (conflict) are
// additional entries here, not a restructuring of this loop. `dryRunOnly` sections print
// only under `--dry-run`: `kept` names every config file the consumer owns, which is
// exactly what makes it too noisy for a default run.
const REPORT_SECTIONS = [
  { field: 'toCreate', outcome: 'created' },
  { field: 'toUpdate', outcome: 'updated' },
  {
    field: 'toRepair',
    outcome: 'repaired',
    note: () => 'already current — version marker resynced',
  },
  {
    field: 'kept',
    outcome: 'kept',
    dryRunOnly: true,
    note: () => "consumer-owned — apply never writes it once it's there",
  },
  {
    field: 'defaultChanged',
    outcome: 'default-changed',
    note: (filePath) =>
      `seedling's shipped default moved since you got this file — see: seedling diff ${filePath}`,
  },
  {
    field: 'toOverwrite',
    outcome: 'overwrote',
    note: () => 'locally edited — the incoming version won; move your change upstream instead',
  },
  { field: 'toMerge', outcome: 'merged', note: () => 'three-way merge — review with git diff' },
  {
    field: 'collision',
    outcome: 'collision',
    note: (filePath) =>
      `exists in your tree, not tracked by seedling — run "seedling apply --force ${filePath}" if it's seedling's file, or rename yours if it isn't`,
  },
  {
    field: 'conflict',
    outcome: 'conflict',
    note: (filePath, result) => {
      const sidePath = `${CONFLICT_DIR}/${filePath}`;
      const reason = result.conflictReason[filePath];
      const nextStep = `see ${sidePath}, resolve there and re-apply, or run "seedling apply --force ${filePath}" to take the incoming version`;
      if (reason === 'unavailable')
        return `git merge-file could not be run (git not on PATH) — ${nextStep}`;
      if (reason === 'two-way')
        return `only a two-way diff was possible, no stored base — ${nextStep}`;
      if (reason === 'binary') return `binary content couldn't be merged — ${nextStep}`;
      return nextStep;
    },
  },
];
const OUTCOME_WIDTH = Math.max(...REPORT_SECTIONS.map(({ outcome }) => outcome.length));

const [, , command, ...rest] = process.argv;

if (command === 'diff') {
  const [filePath] = rest;
  if (!filePath) {
    console.error('Usage: seedling diff <path>');
    process.exit(1);
  }

  const result = diffAgainstShipped({ packageRoot, targetDir: process.cwd(), filePath });

  if (result.status === 'not-shipped') {
    console.error(`error: seedling does not ship ${filePath}`);
    process.exit(1);
  }
  if (result.status === 'missing') {
    console.error(`error: ${filePath} is not in your tree`);
    process.exit(1);
  }
  if (result.status === 'current') {
    console.log(`${filePath} is current — no differences from what seedling ships.`);
    process.exit(0);
  }
  process.stdout.write(result.diff);
  process.exit(0);
}

if (command !== 'apply') {
  console.error('Usage: seedling apply [--dry-run] | seedling diff <path>');
  process.exit(1);
}

const dryRun = rest.includes('--dry-run');
const targetDir = process.cwd();

const result = applyFromSource({
  packageRoot,
  targetDir,
  ref: resolveRef(targetDir),
  dryRun,
});

if (dryRun) {
  console.log('Dry run — nothing was written.\n');
}

for (const { field, outcome, note, dryRunOnly } of REPORT_SECTIONS) {
  if (dryRunOnly && !dryRun) continue;
  for (const filePath of result[field]) {
    const suffix = note ? `  (${note(filePath, result)})` : '';
    console.log(`${outcome.padEnd(OUTCOME_WIDTH)} ${filePath}${suffix}`);
  }
}
if (result.mergePackageJson) console.log('merged   package.json (scripts/devDependencies)');

if (result.toMerge.length > 0) {
  console.log(
    `\n${result.toMerge.length} file(s) merged automatically — review the diff before committing.`,
  );
}

if (result.collision.length > 0) {
  console.log(
    `\n${result.collision.length} file(s) collided — present in your tree but never recorded by seedling.`,
  );
}

if (result.conflict.length > 0) {
  console.log(
    `\n${result.conflict.length} file(s) conflicted — see the note on each line above to resolve.`,
  );
}

if (result.mergeEngineUnavailable) {
  console.error('');
  console.error('warning: git merge-file could not be run (git not found on PATH) — files that');
  console.error('         could otherwise have been merged landed as conflicts instead. Install');
  console.error('         git and re-run to enable automatic three-way merges.');
}

if (result.brokenImports.length > 0) {
  console.error('');
  for (const { importer, dependency } of result.brokenImports) {
    console.error(`error: wrote ${importer}, which imports ${dependency} — but that file was left`);
    console.error(
      `       unwritten (a conflict or a collision) and may not satisfy the new imports.`,
    );
  }
  console.error('');
  console.error(
    'To bring that file back under automatic updates, resolve its conflict or collision',
  );
  console.error(
    '(see "Updating later" in the seedling README) — e.g. seedling apply --force <path> —',
  );
  console.error('then re-run: npx seedling apply');
  process.exit(1);
}
