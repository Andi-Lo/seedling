import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import path from 'node:path';
import { HOOK_EVENTS } from '../.claude/skills/seed/scripts/hooks/dispatch.mjs';
import {
  CLAUDE_RULES_PATH,
  renderClaudeRules,
} from '../.claude/skills/seed/scripts/instructions/rules.mjs';

const packageRoot = path.resolve(import.meta.dirname, '..');

const BUNDLE_PATH = '.claude/skills/seed';
const SETTINGS_PATH = '.claude/settings.json';
const HOOK_COMMAND_PREFIX = `node "\${CLAUDE_PROJECT_DIR:-.}/${BUNDLE_PATH}/scripts/seed.mjs" hook `;
const HOOK_TIMEOUTS = { SessionStart: 600, SubagentStart: 600, Stop: 300 };
const SKIPPED_BUNDLE_FILES = /(\.test\.mjs|^\.DS_Store)$/;

const MEMORY_LOG_ATTRIBUTES = `# The memory log is append-only and two branches appending at once is the common case. \`union\`
# keeps both sides' lines instead of conflict markers; the read path never trusts file order. The
# glob lets a rotated archive segment inherit the rule.
memory/*.jsonl merge=union
`;

const CONTEXT_STUB = `# Project

## Language

_No terms defined yet — see \`${BUNDLE_PATH}/docs/domain.md\` and the \`domain-modeling\` method._
`;

// Git tracks no empty directory, so each of these is created with a .gitkeep.
const CONSUMER_DIRECTORIES = ['.seed/issues', '.seed/memory', 'docs/adr'];
const CONSUMER_FILES = {
  '.seed/config.json': `${JSON.stringify({ gate: { steps: [] } }, null, 2)}\n`,
  '.seed/.local/.gitignore': '*\n',
  '.seed/.gitattributes': MEMORY_LOG_ATTRIBUTES,
  'CONTEXT.md': CONTEXT_STUB,
};

function frozenHookEntries() {
  return Object.fromEntries(
    HOOK_EVENTS.map((event) => {
      const hook = { type: 'command', command: `${HOOK_COMMAND_PREFIX}${event}` };
      if (HOOK_TIMEOUTS[event]) hook.timeout = HOOK_TIMEOUTS[event];
      return [event, { hooks: [hook] }];
    }),
  );
}

function listFiles(dir, prefix = '') {
  return readdirSync(path.join(dir, prefix), { withFileTypes: true }).flatMap((entry) => {
    const relative = prefix ? `${prefix}/${entry.name}` : entry.name;
    return entry.isDirectory() ? listFiles(dir, relative) : [relative];
  });
}

function readIfPresent(file) {
  return existsSync(file) ? readFileSync(file) : null;
}

function bundleFiles(sourceRoot) {
  const bundle = path.join(sourceRoot, BUNDLE_PATH);
  return listFiles(bundle)
    .filter((file) => !SKIPPED_BUNDLE_FILES.test(path.basename(file)))
    .map((file) => [file, readFileSync(path.join(bundle, file))]);
}

function pruneEmptyDirectories(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) pruneEmptyDirectories(path.join(dir, entry.name));
  }
  if (readdirSync(dir).length === 0) rmSync(dir, { recursive: true });
}

function isSelf(sourceRoot, targetDir) {
  const bundle = path.join(sourceRoot, BUNDLE_PATH);
  const target = path.join(targetDir, BUNDLE_PATH);
  return existsSync(target) && realpathSync(bundle) === realpathSync(target);
}

function writeFileMakingDirs(file, content) {
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, content);
}

function syncBundle(sourceRoot, targetDir, report) {
  const desired = new Map(bundleFiles(sourceRoot));
  const target = path.join(targetDir, BUNDLE_PATH);
  const existing = existsSync(target) ? listFiles(target) : [];
  for (const file of existing) {
    if (desired.has(file)) continue;
    rmSync(path.join(target, file));
    report.push({ outcome: 'removed', path: `${BUNDLE_PATH}/${file}` });
  }
  for (const [file, content] of desired) {
    const current = readIfPresent(path.join(target, file));
    if (current && current.equals(content)) continue;
    writeFileMakingDirs(path.join(target, file), content);
    report.push({ outcome: 'wrote', path: `${BUNDLE_PATH}/${file}` });
  }
  if (existsSync(target)) pruneEmptyDirectories(target);
}

function syncRules(sourceRoot, targetDir, report) {
  const source = readFileSync(
    path.join(sourceRoot, BUNDLE_PATH, 'docs', 'instructions.md'),
    'utf8',
  );
  const rendered = renderClaudeRules(source);
  const file = path.join(targetDir, CLAUDE_RULES_PATH);
  if (readIfPresent(file)?.toString('utf8') === rendered) return;
  writeFileMakingDirs(file, rendered);
  report.push({ outcome: 'wrote', path: CLAUDE_RULES_PATH.split(path.sep).join('/') });
}

function withoutFrozenHooks(entry) {
  if (!Array.isArray(entry?.hooks)) return entry;
  const hooks = entry.hooks.filter((hook) => !hook?.command?.startsWith(HOOK_COMMAND_PREFIX));
  return hooks.length === entry.hooks.length ? entry : { ...entry, hooks };
}

function withFrozenHookBlock(settings) {
  const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
  if (!isObject(settings) || !(settings.hooks === undefined || isObject(settings.hooks))) {
    throw new Error(`${SETTINGS_PATH} must be an object whose "hooks" is an object`);
  }
  const frozen = frozenHookEntries();
  const hooks = { ...settings.hooks };
  for (const event of HOOK_EVENTS) {
    if (!(hooks[event] === undefined || Array.isArray(hooks[event]))) {
      throw new Error(`${SETTINGS_PATH}: hooks.${event} must be an array`);
    }
    const kept = (hooks[event] ?? []).flatMap((entry) => {
      const stripped = withoutFrozenHooks(entry);
      return stripped !== entry && stripped.hooks.length === 0 ? [] : [stripped];
    });
    hooks[event] = [frozen[event], ...kept];
  }
  return { ...settings, hooks };
}

// Reads and validates before any write, so a settings file seedling cannot merge into leaves the
// project untouched.
function planSettings(targetDir) {
  const raw = readIfPresent(path.join(targetDir, SETTINGS_PATH));
  let current = {};
  if (raw !== null) {
    try {
      current = JSON.parse(raw);
    } catch (error) {
      throw new Error(`${SETTINGS_PATH} is not valid JSON: ${error.message}`, { cause: error });
    }
  }
  return { exists: raw !== null, current, next: withFrozenHookBlock(current) };
}

function syncHookBlock(targetDir, plan, report) {
  if (plan.exists && JSON.stringify(plan.next) === JSON.stringify(plan.current)) return;
  writeFileMakingDirs(
    path.join(targetDir, SETTINGS_PATH),
    `${JSON.stringify(plan.next, null, 2)}\n`,
  );
  report.push({ outcome: plan.exists ? 'wrote' : 'created', path: SETTINGS_PATH });
}

function createConsumerPaths(targetDir, report) {
  for (const directory of CONSUMER_DIRECTORIES) {
    if (existsSync(path.join(targetDir, directory))) continue;
    writeFileMakingDirs(path.join(targetDir, directory, '.gitkeep'), '');
    report.push({ outcome: 'created', path: `${directory}/.gitkeep` });
  }
  for (const [file, content] of Object.entries(CONSUMER_FILES)) {
    if (existsSync(path.join(targetDir, file))) continue;
    writeFileMakingDirs(path.join(targetDir, file), content);
    report.push({ outcome: 'created', path: file });
  }
}

/**
 * Installs or updates seedling in `targetDir` from the bundle at `sourceRoot` (the package root by
 * default) and returns one `{ outcome, path }` entry per path `wrote`, `created`, or `removed`; an
 * empty array means the project was already current.
 *
 * Replaces the bundle, the Claude rules file, and seedling's hook entries, and creates missing
 * consumer paths without ever rewriting them. The bundle copy is skipped when `targetDir` already
 * holds that same directory. Throws before writing anything when `.claude/settings.json` is not
 * valid JSON or has a shape the hook block cannot merge into.
 */
export function sync({ sourceRoot = packageRoot, targetDir }) {
  const settings = planSettings(targetDir);
  const report = [];
  if (!isSelf(sourceRoot, targetDir)) syncBundle(sourceRoot, targetDir, report);
  syncRules(sourceRoot, targetDir, report);
  syncHookBlock(targetDir, settings, report);
  createConsumerPaths(targetDir, report);
  return report;
}

/** Renders a `sync` or `migrate` report as one aligned line per path, with an entry's `note` in parentheses, or `Already up to date.` when empty. */
export function formatReport(report) {
  if (report.length === 0) return 'Already up to date.';
  const width = Math.max(...report.map(({ outcome }) => outcome.length));
  return report
    .map(
      ({ outcome, path: file, note }) =>
        `${outcome.padEnd(width)} ${file}${note ? `  (${note})` : ''}`,
    )
    .join('\n');
}
