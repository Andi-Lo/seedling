#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createInterface } from 'node:readline/promises';
import {
  applyFromSource,
  diffAgainstShipped,
  toDistPath,
  CONFLICT_DIR,
} from '../scripts/lib/dist-apply.mjs';
import { createForceResolver } from '../scripts/lib/force-resolver.mjs';
import { createInteractiveResolver } from '../scripts/lib/interactive-resolver.mjs';
import { backfillFromSource } from '../scripts/lib/backfill-base.mjs';
import { migrateClaudeMdFromSource } from '../scripts/lib/migrate-claude-md.mjs';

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
      `exists in your tree, not tracked by seedling — run "seedling apply --force ${filePath}" if it's seedling's file, "seedling apply --interactive" to decide with the diff in front of you, or rename yours if it isn't`,
  },
  {
    field: 'conflict',
    outcome: 'conflict',
    note: (filePath, result) => {
      const sidePath = `${CONFLICT_DIR}/${filePath}`;
      const reason = result.conflictReason[filePath];
      const nextStep = `see ${sidePath}, resolve there and re-apply, run "seedling apply --force ${filePath}" to take the incoming version, or "seedling apply --interactive" to decide with the diff in front of you`;
      if (reason === 'unavailable')
        return `git merge-file could not be run (git not on PATH) — ${nextStep}`;
      if (reason === 'two-way')
        return `only a two-way diff was possible, no stored base — ${nextStep}`;
      if (reason === 'binary') return `binary content couldn't be merged — ${nextStep}`;
      return nextStep;
    },
  },
  {
    field: 'resolved',
    outcome: 'overwrote',
    note: (filePath, result) => `resolved: ${result.resolutionLabel}`,
  },
  { field: 'removed', outcome: 'removed' },
  {
    field: 'orphaned',
    outcome: 'orphaned',
    note: (filePath, result) => result.orphanedMessage[filePath],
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

if (command === 'backfill-base') {
  const matching = rest.includes('--matching');
  const paths = rest.filter((arg) => arg !== '--matching' && !arg.startsWith('--')).map(toDistPath);

  if (!matching && paths.length === 0) {
    console.error(
      'Usage: seedling backfill-base <path...> | seedling backfill-base --matching [<path...>]',
    );
    process.exit(1);
  }

  const result = backfillFromSource({ packageRoot, targetDir: process.cwd(), paths, matching });

  for (const filePath of result.recorded) {
    console.log(`recorded ${filePath}`);
  }
  for (const filePath of result.refused) {
    console.log(
      `refused  ${filePath}  (differs from the installed content — name it explicitly: seedling backfill-base ${filePath})`,
    );
  }
  for (const { message } of result.errors) {
    console.error(`error: ${message}`);
  }
  if (result.recorded.length === 0 && result.refused.length === 0 && result.errors.length === 0) {
    console.log('Nothing to backfill.');
  }

  process.exit(result.errors.length > 0 ? 1 : 0);
}

if (command === 'migrate' && rest[0] === 'claude-md') {
  const result = migrateClaudeMdFromSource({ packageRoot, targetDir: process.cwd() });

  if (!result.changed) {
    if (result.unmatched.length > 0) {
      console.log("CLAUDE.md wasn't changed — these sections couldn't be matched exactly:");
      for (const heading of result.unmatched) {
        console.log(`  ${heading}`);
      }
      console.log('Edited by hand since seedling shipped them — resolve by hand, or not at all.');
    } else {
      console.log('Nothing to migrate — CLAUDE.md carries no seedling sections.');
    }
    process.exit(0);
  }

  console.log('Removed from CLAUDE.md:');
  for (const heading of result.removed) {
    console.log(`  ${heading}`);
  }
  process.exit(0);
}

if (command !== 'apply') {
  console.error(
    'Usage: seedling apply [--dry-run] [--force [<path>...]] [--interactive] | seedling diff <path> | seedling backfill-base <path...> | seedling migrate claude-md',
  );
  process.exit(1);
}

// `--force` takes every argument after it up to the next `--flag` as a path; `--interactive`
// and `--dry-run` are bare switches, order-independent otherwise.
const dryRun = rest.includes('--dry-run');
const interactive = rest.includes('--interactive');
const forceIndex = rest.indexOf('--force');
const force = forceIndex !== -1;
const forcePaths = force
  ? rest
      .slice(forceIndex + 1)
      .filter((arg) => !arg.startsWith('--'))
      .map(toDistPath)
  : [];

if (force && interactive) {
  console.error('error: --force and --interactive cannot be combined');
  process.exit(1);
}
if (interactive && dryRun) {
  console.error('error: --interactive cannot be combined with --dry-run');
  process.exit(1);
}

const targetDir = process.cwd();
const ref = resolveRef(targetDir);

let resolve;
let resolutionLabel;
let closeInteractive = () => {};

if (force) {
  // A plain, resolver-free classification first — the same plan a resolver-free apply
  // would compute — so a `--force <path>` naming something that isn't a conflict,
  // collision, kept, or orphaned file is reported and nothing changes, before
  // applyFromSource ever writes anything for real. An orphaned name only needs to pass this
  // validation — it never goes through the resolver itself (see createForceResolver's doc
  // comment); `forcePaths` below is what actually deletes it.
  const dryPlan = applyFromSource({ packageRoot, targetDir, ref, dryRun: true });
  try {
    resolve = createForceResolver(forcePaths, [
      ...dryPlan.conflict,
      ...dryPlan.collision,
      ...dryPlan.kept,
      ...dryPlan.orphaned,
    ]);
  } catch (err) {
    console.error(`error: ${err.message}`);
    process.exit(1);
  }
  resolutionLabel = '--force';
} else if (interactive) {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  closeInteractive = () => rl.close();
  resolve = createInteractiveResolver({
    ask: (prompt) => rl.question(prompt),
    write: (text) => process.stdout.write(text),
  });
  resolutionLabel = 'interactive';
}

const result = await applyFromSource({
  packageRoot,
  targetDir,
  ref,
  dryRun,
  ...(resolve ? { resolve } : {}),
  // Only ever non-empty under `--force <path…>`; an orphaned name in it resolves straight to
  // deletion (see scripts/lib/dist-apply.mjs's applyDist doc comment) rather than going
  // through `resolve`, which has no incoming content for a retired path to offer.
  forcePaths,
});
closeInteractive();
result.resolutionLabel = resolutionLabel;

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
if (result.mergePackageJson) {
  console.log(`${'merged'.padEnd(OUTCOME_WIDTH)} package.json (scripts/devDependencies)`);
}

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

for (const hint of result.hints) {
  console.log(`\n${hint}`);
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
