import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { sync } from '../sync.mjs';
import {
  DEPARTING_SKILLS,
  DEV_DEPENDENCIES,
  GATE_STEPS_PATH,
  GITIGNORE_LINES,
  HOOK_COMMAND,
  LOCAL_STATE_MOVES,
  SCRIPTS,
  SKILLS_DIRECTORY,
  STALE_CONFIG_PATHS,
  SYNC_OWNED_PATHS,
  V4_DIRECTORY,
  V4_MARKER_PATH,
} from './v4.mjs';

const hashOf = (file) => createHash('sha256').update(readFileSync(file)).digest('hex');

function readJsonFile(targetDir, file) {
  try {
    return JSON.parse(readFileSync(path.join(targetDir, file), 'utf8'));
  } catch (error) {
    throw new Error(`${file} is not valid JSON: ${error.message}`, { cause: error });
  }
}

function assertCleanTree(targetDir) {
  let status;
  try {
    status = execFileSync('git', ['status', '--porcelain'], { cwd: targetDir, encoding: 'utf8' });
  } catch {
    throw new Error(
      'migrate --write needs a git repository, so its changes form one reviewable diff',
    );
  }
  if (status.trim()) {
    throw new Error('migrate --write refuses uncommitted changes: commit or stash them first');
  }
}

function isClean(targetDir) {
  try {
    assertCleanTree(targetDir);
    return true;
  } catch {
    return false;
  }
}

// Harness files and Skills sort into those still matching the hash the marker recorded and those
// edited since. A Skill is one unit: a single edited file keeps the whole Skill. `removed` names
// what the report shows (files and whole Skills); `deleteFiles` is what leaves the disk, so a file
// the consumer added inside a removed Skill survives.
function classifyOwnedFiles(targetDir, marker) {
  const matches = (file) => hashOf(path.join(targetDir, file)) === marker.files[file];
  const owned = { removed: [], deleteFiles: [], orphaned: [], handedOver: [] };
  const skills = new Map();

  for (const file of Object.keys(marker.files)) {
    if (SYNC_OWNED_PATHS.includes(file) || !existsSync(path.join(targetDir, file))) continue;
    if (file.startsWith(`${SKILLS_DIRECTORY}/`)) {
      const [name] = file.slice(SKILLS_DIRECTORY.length + 1).split('/');
      skills.set(name, [...(skills.get(name) ?? []), file]);
    } else if (marker.classes[file] === 'harness' || STALE_CONFIG_PATHS.includes(file)) {
      if (matches(file)) {
        owned.removed.push(file);
        owned.deleteFiles.push(file);
      } else owned.orphaned.push(file);
    }
  }

  for (const [name, files] of skills) {
    const skillPath = `${SKILLS_DIRECTORY}/${name}`;
    if (DEPARTING_SKILLS.includes(name)) owned.handedOver.push(skillPath);
    else if (files.every(matches)) {
      owned.removed.push(skillPath);
      owned.deleteFiles.push(...files);
    } else owned.orphaned.push(skillPath);
  }
  return owned;
}

function pruneEmptyParents(targetDir, file) {
  for (let dir = path.dirname(file); dir !== '.'; dir = path.dirname(dir)) {
    const absolute = path.join(targetDir, dir);
    if (!existsSync(absolute) || readdirSync(absolute).length > 0) return;
    rmSync(absolute, { recursive: true });
  }
}

function planPackageJson(targetDir) {
  const file = path.join(targetDir, 'package.json');
  if (!existsSync(file)) return null;
  const raw = readFileSync(file, 'utf8');
  const pkg = JSON.parse(raw);
  const removedScripts = Object.keys(SCRIPTS).filter((key) => pkg.scripts?.[key] === SCRIPTS[key]);
  const devDependencies = DEV_DEPENDENCIES.filter((name) => pkg.devDependencies?.[name]);
  const indent = raw.match(/^([ \t]+)"/m)?.[1] ?? '  ';
  for (const key of removedScripts) delete pkg.scripts[key];
  return {
    removedScripts,
    devDependencies,
    content: removedScripts.length > 0 ? `${JSON.stringify(pkg, null, indent)}\n` : null,
  };
}

function planSettings(targetDir) {
  const file = path.join(targetDir, '.claude/settings.json');
  if (!existsSync(file)) return null;
  const settings = readJsonFile(targetDir, '.claude/settings.json');
  let changed = false;
  for (const [event, entries] of Object.entries(settings.hooks ?? {})) {
    if (!Array.isArray(entries)) continue;
    const kept = entries.flatMap((entry) => {
      if (!Array.isArray(entry?.hooks)) return [entry];
      const hooks = entry.hooks.filter((hook) => !HOOK_COMMAND.test(hook?.command ?? ''));
      if (hooks.length === entry.hooks.length) return [entry];
      changed = true;
      return hooks.length > 0 ? [{ ...entry, hooks }] : [];
    });
    if (kept.length > 0) settings.hooks[event] = kept;
    else delete settings.hooks[event];
  }
  return changed ? `${JSON.stringify(settings, null, 2)}\n` : null;
}

// Drops the lines in GITIGNORE_LINES and the blank line that separated each from the next block.
function planGitignore(targetDir) {
  const file = path.join(targetDir, '.gitignore');
  if (!existsSync(file)) return null;
  const lines = readFileSync(file, 'utf8').split('\n');
  const kept = [];
  let previousDropped = false;
  for (const line of lines) {
    const drop = GITIGNORE_LINES.includes(line) || (previousDropped && line === '');
    if (!drop) kept.push(line);
    previousDropped = drop;
  }
  return kept.length === lines.length ? null : kept.join('\n');
}

// A step calls v4 seedling when its command names a file the marker records as harness, or runs a
// package script this migration removes.
async function planGateConfig(targetDir, marker, removedScripts) {
  const file = path.join(targetDir, GATE_STEPS_PATH);
  if (!existsSync(file)) return null;
  const { GATE_STEPS: steps } = await import(pathToFileURL(file).href);
  if (!Array.isArray(steps))
    throw new Error(`${GATE_STEPS_PATH} does not export a GATE_STEPS array`);
  const harnessPaths = Object.keys(marker.files).filter(
    (file) => marker.classes[file] === 'harness',
  );
  const callsV4 = ({ command = '' }) =>
    harnessPaths.some((file) => command.includes(file)) ||
    removedScripts.some((key) => command.startsWith(`npm run ${key}`));
  return {
    kept: steps.filter((step) => !callsV4(step)),
    dropped: steps.filter(callsV4),
  };
}

/**
 * Moves the v4 consumer at `targetDir` to v5 and returns `{ report }`, one `{ outcome, path, note }`
 * entry per change. Without `write` it only plans: the tree is left as it was. With `write` it
 * throws, before changing anything, when the working tree has uncommitted changes. A project
 * without the v4 marker has nothing to migrate and gets an empty report.
 */
export async function migrate({ targetDir, write = false }) {
  const markerFile = path.join(targetDir, V4_MARKER_PATH);
  if (!existsSync(markerFile)) return { report: [] };
  if (write) assertCleanTree(targetDir);

  const marker = readJsonFile(targetDir, V4_MARKER_PATH);
  const owned = classifyOwnedFiles(targetDir, marker);
  const packageJson = planPackageJson(targetDir);
  const settings = planSettings(targetDir);
  const gitignore = planGitignore(targetDir);
  const gate = await planGateConfig(targetDir, marker, packageJson?.removedScripts ?? []);
  const moves = Object.entries(LOCAL_STATE_MOVES).filter(([from]) =>
    existsSync(path.join(targetDir, from)),
  );
  const configExists = existsSync(path.join(targetDir, '.seed/config.json'));

  const report = [
    ...owned.removed.map((file) => ({ outcome: 'removed', path: file })),
    ...owned.orphaned.map((file) => ({
      outcome: 'orphaned',
      path: file,
      note: 'edited since v4 shipped it; left in place',
    })),
    ...owned.handedOver.map((file) => ({
      outcome: 'handed-over',
      path: file,
      note: 'no longer ships with seedling; it is yours now',
    })),
    ...moves.map(([from, to]) => ({ outcome: 'moved', path: from, note: `to ${to}` })),
  ];
  if (packageJson?.content) {
    report.push({
      outcome: 'edited',
      path: 'package.json',
      note: `removed scripts: ${packageJson.removedScripts.join(', ')}`,
    });
  }
  if (packageJson?.devDependencies.length) {
    report.push({
      outcome: 'kept',
      path: `devDependencies: ${packageJson.devDependencies.join(', ')}`,
      note: 'v4 added these; v5 needs none of them, so drop any your own tooling does not use',
    });
  }
  if (settings)
    report.push({
      outcome: 'edited',
      path: '.claude/settings.json',
      note: 'removed v4 hook entries',
    });
  if (gitignore !== null)
    report.push({ outcome: 'edited', path: '.gitignore', note: 'removed seedling tracker lines' });
  if (gate) {
    report.push({
      outcome: 'removed',
      path: GATE_STEPS_PATH,
      note: configExists
        ? '.seed/config.json exists, so your steps stay out of it'
        : `${gate.kept.length} step(s) go to .seed/config.json`,
    });
    for (const step of gate.dropped) {
      report.push({ outcome: 'dropped', path: `gate step "${step.name}"`, note: step.command });
    }
  }

  if (!write) {
    report.push({
      outcome: 'sync',
      path: V4_DIRECTORY,
      note: 'installs the Seed bundle, then removes .seedling/',
    });
    if (!isClean(targetDir)) {
      report.push({
        outcome: 'warning',
        path: 'working tree',
        note: '--write refuses uncommitted changes',
      });
    }
    return { report };
  }

  for (const file of owned.deleteFiles) {
    rmSync(path.join(targetDir, file));
    pruneEmptyParents(targetDir, file);
  }
  for (const [from, to] of moves) {
    mkdirSync(path.dirname(path.join(targetDir, to)), { recursive: true });
    renameSync(path.join(targetDir, from), path.join(targetDir, to));
  }
  if (packageJson?.content)
    writeFileSync(path.join(targetDir, 'package.json'), packageJson.content);
  if (settings) writeFileSync(path.join(targetDir, '.claude/settings.json'), settings);
  if (gitignore !== null) writeFileSync(path.join(targetDir, '.gitignore'), gitignore);
  if (gate) {
    if (!configExists) {
      mkdirSync(path.join(targetDir, '.seed'), { recursive: true });
      writeFileSync(
        path.join(targetDir, '.seed/config.json'),
        `${JSON.stringify({ gate: { steps: gate.kept } }, null, 2)}\n`,
      );
    }
    rmSync(path.join(targetDir, GATE_STEPS_PATH));
    pruneEmptyParents(targetDir, GATE_STEPS_PATH);
  }
  report.push(...sync({ targetDir }));
  rmSync(path.join(targetDir, V4_DIRECTORY), { recursive: true, force: true });
  return { report };
}
