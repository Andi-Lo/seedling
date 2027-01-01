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
import {
  GOOGLE_HOOK_EVENTS,
  GOOGLE_TOOL_MATCHER,
} from '../.claude/skills/seed/scripts/google/translate.mjs';
import { HOOK_EVENTS } from '../.claude/skills/seed/scripts/hooks/dispatch.mjs';
import {
  CLAUDE_RULES_PATH,
  GOOGLE_RULES_FRONTMATTER,
  renderRules,
} from '../.claude/skills/seed/scripts/instructions/rules.mjs';

const packageRoot = path.resolve(import.meta.dirname, '..');

const BUNDLE_PATH = '.claude/skills/seed';
const SETTINGS_PATH = '.claude/settings.json';
const HOOK_COMMAND_PREFIX = `node "\${CLAUDE_PROJECT_DIR:-.}/${BUNDLE_PATH}/scripts/seed.mjs" hook `;
const HOOK_TIMEOUTS = { SessionStart: 600, SubagentStart: 600, Stop: 300 };
const SKIPPED_BUNDLE_FILES = /(\.test\.mjs|^\.DS_Store)$/;

const PI_BUNDLE_PATH = '.pi/skills/seed';
const PI_RULES_PATH = '.pi/APPEND_SYSTEM.md';
const HOOK_REGISTRATION = "the host's hook registration";

const GOOGLE_BUNDLE_PATH = '.agents/skills/seed';
const GOOGLE_RULES_PATH = '.agents/rules/seedling.md';
const GOOGLE_HOOKS_PATH = '.agents/hooks.json';
const GOOGLE_HOOK_KEY = 'seedling';
const GOOGLE_HOOK_COMMAND_PREFIX = 'node ./skills/seed/scripts/seed.mjs google-hook ';
const GOOGLE_MATCHED_EVENTS = new Set(['PreToolUse', 'PostToolUse']);

// The source tree is the Claude copy. Another host's copy is the same bundle with each entry of
// `rewrites` substituted, in order. A substitution reaches only a path written as one literal, so
// bundle code never builds one of these paths from segments.
const HOSTS = {
  claude: {
    bundlePath: BUNDLE_PATH,
    rulesPath: CLAUDE_RULES_PATH,
    rewrites: [],
    writesHookBlock: true,
  },
  pi: {
    bundlePath: PI_BUNDLE_PATH,
    rulesPath: PI_RULES_PATH,
    rewrites: [
      [BUNDLE_PATH, PI_BUNDLE_PATH],
      [CLAUDE_RULES_PATH, PI_RULES_PATH],
      // Prose also names the rules directory; pi reads one rules file.
      ['.claude/rules/', PI_RULES_PATH],
      // Pi registers hooks through its shim, not a settings file, so the prose names the role.
      [`\`${SETTINGS_PATH}\``, HOOK_REGISTRATION],
      [SETTINGS_PATH, HOOK_REGISTRATION],
      // Claude Code's worktree directory has no pi counterpart.
      [' (`.claude/worktrees/<slug>/`)', ''],
    ],
    writesHookBlock: false,
    extensionPath: '.pi/extensions/seed/index.js',
  },
  google: {
    bundlePath: GOOGLE_BUNDLE_PATH,
    rulesPath: GOOGLE_RULES_PATH,
    rulesFrontmatter: GOOGLE_RULES_FRONTMATTER,
    rewrites: [
      [BUNDLE_PATH, GOOGLE_BUNDLE_PATH],
      [CLAUDE_RULES_PATH, GOOGLE_RULES_PATH],
      ['.claude/rules/', '.agents/rules/'],
      [SETTINGS_PATH, GOOGLE_HOOKS_PATH],
      [' (`.claude/worktrees/<slug>/`)', ''],
    ],
    writesHookBlock: false,
    writesGoogleHooks: true,
  },
};
const DEFAULT_HOSTS = ['claude'];
export const HOST_FLAGS = Object.keys(HOSTS).map((host) => `--${host}`);

const MEMORY_LOG_ATTRIBUTES = `# The memory log is append-only and two branches appending at once is the common case. \`union\`
# keeps both sides' lines instead of conflict markers; the read path never trusts file order. The
# glob lets a rotated archive segment inherit the rule.
memory/*.jsonl merge=union
`;

const contextStub = (bundlePath) => `# Project

## Language

_No terms defined yet — see \`${bundlePath}/docs/domain.md\` and the \`domain-modeling\` method._
`;

// Git tracks no empty directory, so each of these is created with a .gitkeep.
const CONSUMER_DIRECTORIES = ['.seed/issues', '.seed/memory', 'docs/adr'];
const consumerFiles = (bundlePath) => ({
  '.seed/config.json': `${JSON.stringify({ gate: { steps: [] } }, null, 2)}\n`,
  '.seed/.local/.gitignore': '*\n',
  '.seed/.gitattributes': MEMORY_LOG_ATTRIBUTES,
  'CONTEXT.md': contextStub(bundlePath),
});

function frozenHookEntries() {
  return Object.fromEntries(
    HOOK_EVENTS.map((event) => {
      const hook = { type: 'command', command: `${HOOK_COMMAND_PREFIX}${event}` };
      if (HOOK_TIMEOUTS[event]) hook.timeout = HOOK_TIMEOUTS[event];
      return [event, { hooks: [hook] }];
    }),
  );
}

function googleHookEntry() {
  return Object.fromEntries(
    GOOGLE_HOOK_EVENTS.map((event) => {
      const hook = { type: 'command', command: `${GOOGLE_HOOK_COMMAND_PREFIX}${event}` };
      if (HOOK_TIMEOUTS[event]) hook.timeout = HOOK_TIMEOUTS[event];
      return [
        event,
        GOOGLE_MATCHED_EVENTS.has(event)
          ? [{ matcher: GOOGLE_TOOL_MATCHER, hooks: [hook] }]
          : [hook],
      ];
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

function withRewrites(content, rewrites) {
  if (!content.includes('.claude')) return content;
  const text = rewrites.reduce((acc, [from, to]) => acc.replaceAll(from, to), content.toString());
  return Buffer.from(text);
}

function bundleFiles(sourceRoot, rewrites) {
  const bundle = path.join(sourceRoot, BUNDLE_PATH);
  return listFiles(bundle)
    .filter((file) => !SKIPPED_BUNDLE_FILES.test(path.basename(file)))
    .map((file) => [file, withRewrites(readFileSync(path.join(bundle, file)), rewrites)]);
}

function pruneEmptyDirectories(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) pruneEmptyDirectories(path.join(dir, entry.name));
  }
  if (readdirSync(dir).length === 0) rmSync(dir, { recursive: true });
}

function isSelf(sourceRoot, targetDir, host) {
  const bundle = path.join(sourceRoot, BUNDLE_PATH);
  const target = path.join(targetDir, host.bundlePath);
  return existsSync(target) && realpathSync(bundle) === realpathSync(target);
}

function writeFileMakingDirs(file, content) {
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, content);
}

function syncBundle(sourceRoot, targetDir, host, report) {
  const desired = new Map(bundleFiles(sourceRoot, host.rewrites));
  const target = path.join(targetDir, host.bundlePath);
  const existing = existsSync(target) ? listFiles(target) : [];
  for (const file of existing) {
    if (desired.has(file)) continue;
    rmSync(path.join(target, file));
    report.push({ outcome: 'removed', path: `${host.bundlePath}/${file}` });
  }
  for (const [file, content] of desired) {
    const current = readIfPresent(path.join(target, file));
    if (current && current.equals(content)) continue;
    writeFileMakingDirs(path.join(target, file), content);
    report.push({ outcome: 'wrote', path: `${host.bundlePath}/${file}` });
  }
  if (existsSync(target)) pruneEmptyDirectories(target);
}

function syncRules(sourceRoot, targetDir, host, report) {
  const source = readFileSync(
    path.join(sourceRoot, BUNDLE_PATH, 'docs', 'instructions.md'),
    'utf8',
  );
  const rendered = withRewrites(
    Buffer.from(`${host.rulesFrontmatter ?? ''}${renderRules(source)}`),
    host.rewrites,
  ).toString();
  const file = path.join(targetDir, host.rulesPath);
  if (readIfPresent(file)?.toString('utf8') === rendered) return;
  writeFileMakingDirs(file, rendered);
  report.push({ outcome: 'wrote', path: host.rulesPath });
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

// Reads and validates before any write, so a shared JSON file seedling cannot merge into leaves the
// project untouched.
function planJsonFile(targetDir, filePath, transform) {
  const raw = readIfPresent(path.join(targetDir, filePath));
  let current = {};
  if (raw !== null) {
    try {
      current = JSON.parse(raw);
    } catch (error) {
      throw new Error(`${filePath} is not valid JSON: ${error.message}`, { cause: error });
    }
  }
  return { filePath, exists: raw !== null, current, next: transform(current) };
}

function syncJsonFile(targetDir, plan, report) {
  if (plan.exists && JSON.stringify(plan.next) === JSON.stringify(plan.current)) return;
  writeFileMakingDirs(
    path.join(targetDir, plan.filePath),
    `${JSON.stringify(plan.next, null, 2)}\n`,
  );
  report.push({ outcome: plan.exists ? 'wrote' : 'created', path: plan.filePath });
}

function withGoogleHookEntry(hooks) {
  if (hooks === null || typeof hooks !== 'object' || Array.isArray(hooks)) {
    throw new Error(`${GOOGLE_HOOKS_PATH} must be a JSON object`);
  }
  return { ...hooks, [GOOGLE_HOOK_KEY]: googleHookEntry() };
}

function createConsumerPaths(targetDir, bundlePath, report) {
  for (const directory of CONSUMER_DIRECTORIES) {
    if (existsSync(path.join(targetDir, directory))) continue;
    writeFileMakingDirs(path.join(targetDir, directory, '.gitkeep'), '');
    report.push({ outcome: 'created', path: `${directory}/.gitkeep` });
  }
  for (const [file, content] of Object.entries(consumerFiles(bundlePath))) {
    if (existsSync(path.join(targetDir, file))) continue;
    writeFileMakingDirs(path.join(targetDir, file), content);
    report.push({ outcome: 'created', path: file });
  }
}

/**
 * Reads the host flags of `seedling sync` into host names, in the order given and without
 * repeats; no flag means Claude Code. Throws on anything else, naming the valid flags.
 */
export function parseHostFlags(args) {
  const hosts = args.map((arg) => {
    const host = arg.startsWith('--') ? arg.slice(2) : '';
    if (!Object.hasOwn(HOSTS, host)) {
      throw new Error(`unknown argument ${arg}; the valid flags are ${HOST_FLAGS.join(', ')}`);
    }
    return host;
  });
  return hosts.length === 0 ? DEFAULT_HOSTS : [...new Set(hosts)];
}

/**
 * Installs or updates seedling in `targetDir` from the bundle at `sourceRoot` (the package root by
 * default) and returns one `{ outcome, path }` entry per path `wrote`, `created`, or `removed`; an
 * empty array means the project was already current.
 *
 * `hosts` names the hosts to install (`claude`, `pi`, `google`); it defaults to `['claude']`. For
 * each it replaces that host's bundle copy and rules file. `claude` also replaces seedling's hook
 * entries in `.claude/settings.json`, `pi` writes its extension entry, and `google` replaces the
 * `seedling` entry in `.agents/hooks.json`. Missing consumer paths are created without ever
 * rewriting them. A bundle copy is skipped when `targetDir` already holds the source bundle itself.
 * Throws before writing anything on an unknown host, or when a host's shared hook JSON file is not
 * valid JSON or has a shape seedling cannot merge into.
 */
export function sync({ sourceRoot = packageRoot, targetDir, hosts = DEFAULT_HOSTS }) {
  const unknown = hosts.find((host) => !Object.hasOwn(HOSTS, host));
  if (unknown !== undefined) {
    throw new Error(
      `unknown host ${unknown}; the valid hosts are ${Object.keys(HOSTS).join(', ')}`,
    );
  }
  const selected = [...new Set(hosts.length > 0 ? hosts : DEFAULT_HOSTS)].map(
    (name) => HOSTS[name],
  );
  const settings = selected.some((host) => host.writesHookBlock)
    ? planJsonFile(targetDir, SETTINGS_PATH, withFrozenHookBlock)
    : null;
  const googleHooks = selected.some((host) => host.writesGoogleHooks)
    ? planJsonFile(targetDir, GOOGLE_HOOKS_PATH, withGoogleHookEntry)
    : null;
  const report = [];
  for (const host of selected) {
    if (!isSelf(sourceRoot, targetDir, host)) syncBundle(sourceRoot, targetDir, host, report);
    syncRules(sourceRoot, targetDir, host, report);
    if (host.extensionPath) {
      const relative = path.posix.relative(
        path.posix.dirname(host.extensionPath),
        `${host.bundlePath}/scripts/pi/shim.mjs`,
      );
      const content = `import { createBashTool } from '@earendil-works/pi-coding-agent';\nimport { registerShim } from '${relative}';\n\nexport default function seed(pi) {\n  registerShim(pi, { createBashTool });\n}\n`;
      const file = path.join(targetDir, host.extensionPath);
      if (readIfPresent(file)?.toString('utf8') !== content) {
        writeFileMakingDirs(file, content);
        report.push({ outcome: 'wrote', path: host.extensionPath });
      }
    }
  }
  if (settings) syncJsonFile(targetDir, settings, report);
  if (googleHooks) syncJsonFile(targetDir, googleHooks, report);
  createConsumerPaths(targetDir, selected[0].bundlePath, report);
  return report;
}

/** Renders a `sync` report as one aligned line per path, with an entry's `note` in parentheses, or `Already up to date.` when empty. */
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
