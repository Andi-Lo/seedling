import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { sync } from '../sync.mjs';
import {
  CODE_CONFIG_PATHS,
  CONFLICTS_DIRECTORY,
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

const CONSUMER_CONFIG = '.seed/config.json';
const SETTINGS = '.claude/settings.json';
const SCAN_ROOTS = ['.claude/hooks', 'scripts', '.seed/scripts', '.seed/ui'];

const escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const detectIndent = (raw) => raw.match(/^([ \t]+)"/m)?.[1] ?? '  ';

const hashOf = (file) => createHash('sha256').update(readFileSync(file)).digest('hex');

function readJsonFile(targetDir, file) {
  try {
    return JSON.parse(readFileSync(path.join(targetDir, file), 'utf8'));
  } catch (error) {
    throw new Error(`${file} is not valid JSON: ${error.message}`, { cause: error });
  }
}

// The marker comes from the project, so a path in it must stay inside the project.
function isInside(targetDir, file) {
  const relative = path.relative(targetDir, path.resolve(targetDir, file));
  return relative !== '' && !relative.startsWith('..') && !path.isAbsolute(relative);
}

function uncommittedReason(targetDir) {
  let status;
  try {
    status = execFileSync('git', ['status', '--porcelain'], { cwd: targetDir, encoding: 'utf8' });
  } catch {
    return 'migrate --write needs a git repository, so its changes form one reviewable diff';
  }
  return status.trim()
    ? 'migrate --write refuses uncommitted changes: commit or stash them first'
    : null;
}

function filesUnder(dir) {
  if (!existsSync(dir)) return [];
  if (!statSync(dir).isDirectory()) return [path.basename(dir)];
  return readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => path.relative(dir, path.join(entry.parentPath, entry.name)));
}

function pruneEmptyParents(targetDir, file) {
  for (let dir = path.dirname(file); dir !== '.'; dir = path.dirname(dir)) {
    const absolute = path.join(targetDir, dir);
    if (!existsSync(absolute) || readdirSync(absolute).length > 0) return;
    rmSync(absolute, { recursive: true });
  }
}

// Each plan returns the report lines it contributes and the `apply` that makes them true.

function planOwnedFiles(targetDir, marker) {
  const matches = (file) => hashOf(path.join(targetDir, file)) === marker.files[file];
  const removed = [];
  const deleteFiles = [];
  const orphaned = [];
  const handedOver = [];
  const skills = new Map();

  const candidates = Object.keys(marker.files).filter(
    (file) =>
      isInside(targetDir, file) &&
      !SYNC_OWNED_PATHS.includes(file) &&
      existsSync(path.join(targetDir, file)),
  );
  for (const file of candidates) {
    if (file.startsWith(`${SKILLS_DIRECTORY}/`)) {
      const [name] = file.slice(SKILLS_DIRECTORY.length + 1).split('/');
      skills.set(name, [...(skills.get(name) ?? []), file]);
    } else if (marker.classes[file] === 'harness' || STALE_CONFIG_PATHS.includes(file)) {
      if (matches(file)) {
        removed.push({ outcome: 'removed', path: file });
        deleteFiles.push(file);
      } else orphaned.push(file);
    }
  }

  // A Skill is one unit, and `deleteFiles` omits files the consumer added inside a removed one.
  for (const [name, files] of skills) {
    const skillPath = `${SKILLS_DIRECTORY}/${name}`;
    if (DEPARTING_SKILLS.includes(name)) handedOver.push(skillPath);
    else if (files.every(matches)) {
      const present = filesUnder(path.join(targetDir, skillPath)).length;
      removed.push({
        outcome: 'removed',
        path: skillPath,
        ...(present > files.length && { note: 'files you added inside it stay' }),
      });
      deleteFiles.push(...files);
    } else orphaned.push(skillPath);
  }

  return {
    report: [
      ...removed,
      ...orphaned.map((file) => ({
        outcome: 'orphaned',
        path: file,
        note: 'edited since v4 shipped it; left in place',
      })),
      ...handedOver.map((file) => ({
        outcome: 'handed-over',
        path: file,
        note: 'not in the Seed bundle; yours to keep',
      })),
    ],
    deleteFiles,
    apply() {
      for (const file of deleteFiles) {
        rmSync(path.join(targetDir, file));
        pruneEmptyParents(targetDir, file);
      }
    },
  };
}

// Consumer code that imports a v4 module this migration deletes stops loading.
function planDanglingReferences(targetDir, deletedFiles) {
  const deleted = new Set(deletedFiles);
  const names = deletedFiles.filter((file) => file.endsWith('.mjs')).map((f) => path.basename(f));
  const sources = SCAN_ROOTS.flatMap((root) =>
    filesUnder(path.join(targetDir, root)).map((file) => `${root}/${file}`),
  ).filter(
    (file) =>
      /\.(mjs|cjs|js|ts)$/.test(file) &&
      !file.includes('node_modules/') &&
      !deleted.has(file) &&
      file !== GATE_STEPS_PATH,
  );
  const referencing = sources.filter((file) => {
    const text = readFileSync(path.join(targetDir, file), 'utf8');
    return names.some((name) => text.includes(`/${name}`) || text.includes(`'${name}'`));
  });
  const tests = referencing.filter((file) => /\.test\.[mc]?[jt]s$/.test(file));
  const report = referencing
    .filter((file) => !tests.includes(file))
    .map((file) => ({
      outcome: 'review',
      path: file,
      note: 'names a v4 file this migration removes; update it to the Seed bundle',
    }));
  if (tests.length > 0) {
    report.push({
      outcome: 'review',
      path: `${tests.length} test file(s), e.g. ${tests[0]}`,
      note: 'they test v4 files this migration removes',
    });
  }
  return { report, apply() {} };
}

// An edited settings file in code stops having any effect once v4's reader is gone.
function planCodeConfig(targetDir, marker) {
  const edited = CODE_CONFIG_PATHS.filter(
    (file) =>
      existsSync(path.join(targetDir, file)) &&
      hashOf(path.join(targetDir, file)) !== marker.files[file],
  );
  return {
    report: edited.map((file) => ({
      outcome: 'review',
      path: file,
      note: 'v5 reads these settings from .seed/config.json; move your values there',
    })),
    apply() {},
  };
}

function planConflicts(targetDir) {
  const dir = path.join(targetDir, CONFLICTS_DIRECTORY);
  const files = filesUnder(dir);
  return {
    report:
      files.length > 0
        ? [
            {
              outcome: 'removed',
              path: CONFLICTS_DIRECTORY,
              note: `${files.length} unresolved v4 merge file(s) go with it`,
            },
          ]
        : [],
    apply() {},
  };
}

function planLocalState(targetDir) {
  const present = Object.entries(LOCAL_STATE_MOVES).filter(([from]) =>
    existsSync(path.join(targetDir, from)),
  );
  const blocked = present.filter(([, to]) => existsSync(path.join(targetDir, to)));
  const moves = present.filter((move) => !blocked.includes(move));
  return {
    report: [
      ...moves.map(([from, to]) => ({ outcome: 'moved', path: from, note: `to ${to}` })),
      ...blocked.map(([from, to]) => ({
        outcome: 'review',
        path: from,
        note: `${to} exists, so this file stays`,
      })),
    ],
    apply() {
      for (const [from, to] of moves) {
        mkdirSync(path.dirname(path.join(targetDir, to)), { recursive: true });
        renameSync(path.join(targetDir, from), path.join(targetDir, to));
      }
    },
  };
}

// Also reports `removedScripts`, which the gate plan needs to recognise steps that call them.
function planPackageJson(targetDir) {
  const nothing = { report: [], apply() {}, removedScripts: [] };
  const file = path.join(targetDir, 'package.json');
  if (!existsSync(file)) return nothing;
  const pkg = readJsonFile(targetDir, 'package.json');
  const removedScripts = Object.keys(SCRIPTS).filter((key) => pkg.scripts?.[key] === SCRIPTS[key]);
  const devDependencies = DEV_DEPENDENCIES.filter((name) => pkg.devDependencies?.[name]);
  const report = [];
  if (removedScripts.length > 0) {
    report.push({
      outcome: 'edited',
      path: 'package.json',
      note: `removed scripts: ${removedScripts.join(', ')}`,
    });
  }
  if (devDependencies.length > 0) {
    report.push({
      outcome: 'review',
      path: `devDependencies: ${devDependencies.join(', ')}`,
      note: 'v4 added these; v5 needs none of them, so drop any your own tooling does not use',
    });
  }
  const editedScripts = Object.keys(SCRIPTS).filter(
    (key) => pkg.scripts?.[key] !== undefined && !removedScripts.includes(key),
  );
  if (editedScripts.length > 0) {
    report.push({
      outcome: 'review',
      path: `scripts: ${editedScripts.join(', ')}`,
      note: 'edited since v4 wrote them, so they stay; they may run files migrate removed',
    });
  }
  const indent = detectIndent(readFileSync(file, 'utf8'));
  for (const key of removedScripts) delete pkg.scripts[key];
  return {
    report,
    removedScripts,
    apply() {
      if (removedScripts.length > 0) {
        writeFileSync(file, `${JSON.stringify(pkg, null, indent)}\n`);
      }
    },
  };
}

function planSettings(targetDir) {
  const file = path.join(targetDir, SETTINGS);
  if (!existsSync(file)) return { report: [], apply() {} };
  const settings = readJsonFile(targetDir, SETTINGS);
  const indent = detectIndent(readFileSync(file, 'utf8'));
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
  return {
    report: changed ? [{ outcome: 'edited', path: SETTINGS, note: 'removed v4 hook entries' }] : [],
    apply() {
      if (changed) writeFileSync(file, `${JSON.stringify(settings, null, indent)}\n`);
    },
  };
}

function planGitignore(targetDir) {
  const file = path.join(targetDir, '.gitignore');
  if (!existsSync(file)) return { report: [], apply() {} };
  const lines = readFileSync(file, 'utf8').split('\n');
  const kept = [];
  let previousDropped = false;
  for (const line of lines) {
    const drop = GITIGNORE_LINES.includes(line) || (previousDropped && line === '');
    if (!drop) kept.push(line);
    previousDropped = drop;
  }
  const changed = kept.length !== lines.length;
  if (lines.at(-1) === '' && kept.at(-1) !== '') kept.push('');
  return {
    report: changed
      ? [{ outcome: 'edited', path: '.gitignore', note: 'removed seedling tracker lines' }]
      : [],
    apply() {
      if (changed) writeFileSync(file, kept.join('\n'));
    },
  };
}

async function planGateConfig(targetDir, marker, removedScripts) {
  const file = path.join(targetDir, GATE_STEPS_PATH);
  if (!existsSync(file)) return { report: [], apply() {} };
  const { GATE_STEPS: steps } = await import(pathToFileURL(file).href);
  if (!Array.isArray(steps)) {
    throw new Error(`${GATE_STEPS_PATH} does not export a GATE_STEPS array`);
  }
  const harnessPaths = Object.keys(marker.files).filter((f) => marker.classes[f] === 'harness');
  const runsScript = (command, key) =>
    new RegExp(`(?:^|[\\s&;|])npm run ${escapeRegExp(key)}(?=$|[\\s&;|])`).test(command);
  const callsV4 = ({ command = '' }) =>
    harnessPaths.some((harnessPath) => command.includes(harnessPath)) ||
    removedScripts.some((key) => runsScript(command, key));
  const kept = steps.filter((step) => !callsV4(step));
  const configExists = existsSync(path.join(targetDir, CONSUMER_CONFIG));
  return {
    report: [
      configExists
        ? {
            outcome: 'orphaned',
            path: GATE_STEPS_PATH,
            note: `${CONSUMER_CONFIG} exists, so move your steps there by hand`,
          }
        : {
            outcome: 'removed',
            path: GATE_STEPS_PATH,
            note: `${kept.length} step(s) go to ${CONSUMER_CONFIG}`,
          },
      ...steps.filter(callsV4).map((step) => ({
        outcome: 'dropped',
        path: `gate step "${step.name}"`,
        note: step.command,
      })),
    ],
    apply() {
      if (configExists) return;
      mkdirSync(path.join(targetDir, '.seed'), { recursive: true });
      writeFileSync(
        path.join(targetDir, CONSUMER_CONFIG),
        `${JSON.stringify({ gate: { steps: kept } }, null, 2)}\n`,
      );
      rmSync(file);
      pruneEmptyParents(targetDir, GATE_STEPS_PATH);
    },
  };
}

/**
 * Moves the v4 consumer at `targetDir` to v5 and returns `{ report }`: one `{ outcome, path, note? }`
 * entry per change, in plan order. A project without the v4 marker gets an empty report.
 *
 * Without `write` it only plans, and appends a `warning` line when `write` would refuse. With
 * `write` it removes the unedited v4 files, rewrites `package.json`, `.claude/settings.json` and
 * `.gitignore`, writes Consumer config, runs `sync` (whose report lines it appends), and deletes
 * `.seedling/` last.
 *
 * Planning `import()`s the project's `quality-gate-steps.mjs`, so it runs that file's code, dry
 * run included. Throws, before any change, when `write` finds uncommitted changes or no git
 * repository; throws on a malformed JSON file or a gate steps file without a `GATE_STEPS` array.
 */
export async function migrate({ targetDir, write = false }) {
  if (!existsSync(path.join(targetDir, V4_MARKER_PATH))) return { report: [] };
  const refusal = write ? uncommittedReason(targetDir) : null;
  if (refusal) throw new Error(refusal);

  const marker = readJsonFile(targetDir, V4_MARKER_PATH);
  const packageJson = planPackageJson(targetDir);
  const plans = [
    planOwnedFiles(targetDir, marker),
    planCodeConfig(targetDir, marker),
    planConflicts(targetDir),
    planLocalState(targetDir),
    packageJson,
    planSettings(targetDir),
    planGitignore(targetDir),
    await planGateConfig(targetDir, marker, packageJson.removedScripts),
  ];
  plans.push(planDanglingReferences(targetDir, plans[0].deleteFiles));
  const report = plans.flatMap((plan) => plan.report);

  if (!write) {
    report.push({
      outcome: 'sync',
      path: V4_DIRECTORY,
      note: 'installs the Seed bundle, then removes .seedling/',
    });
    const blocker = uncommittedReason(targetDir);
    if (blocker) report.push({ outcome: 'warning', path: 'working tree', note: blocker });
    return { report };
  }

  for (const plan of plans) plan.apply();
  report.push(...sync({ targetDir }));
  rmSync(path.join(targetDir, V4_DIRECTORY), { recursive: true, force: true });
  return { report };
}
