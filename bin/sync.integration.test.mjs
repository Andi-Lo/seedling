import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, execSync } from 'node:child_process';
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { renderRules } from '../.claude/skills/seed/scripts/instructions/rules.mjs';
import { formatReport, parseHostFlags, sync } from './sync.mjs';

const sourceRoot = path.resolve(import.meta.dirname, '..');
const BUNDLE = '.claude/skills/seed';
const PI_BUNDLE = '.pi/skills/seed';
const PI_RULES = '.pi/APPEND_SYSTEM.md';
const PI_SHIM = '.pi/extensions/seed/index.js';
const GOOGLE_BUNDLE = '.agents/skills/seed';
const GOOGLE_RULES = '.agents/rules/seedling.md';
const GOOGLE_HOOKS = '.agents/hooks.json';
const OWNED = [BUNDLE, '.claude/rules/seedling.md', '.claude/settings.json'];

function scratch(files = {}) {
  const dir = mkdtempSync(path.join(tmpdir(), 'seedling-sync-'));
  for (const [file, content] of Object.entries(files)) write(dir, file, content);
  return dir;
}

function write(dir, file, content) {
  mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
  writeFileSync(path.join(dir, file), content);
}

function read(dir, file) {
  return readFileSync(path.join(dir, file), 'utf8');
}

function snapshot(dir, prefix = '') {
  const files = {};
  for (const entry of readdirSync(path.join(dir, prefix), { withFileTypes: true })) {
    const relative = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (entry.isDirectory()) Object.assign(files, snapshot(dir, relative));
    else files[relative] = readFileSync(path.join(dir, relative), 'utf8');
  }
  return files;
}

function withScratch(files, run) {
  const dir = scratch(files);
  try {
    return run(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

const bundleOf = (dir, bundle = BUNDLE) =>
  Object.fromEntries(
    Object.entries(snapshot(dir, bundle)).map(([file, content]) => [
      file.slice(bundle.length + 1),
      content,
    ]),
  );

const sourceBundle = () =>
  Object.fromEntries(
    Object.entries(bundleOf(sourceRoot)).filter(([file]) => !file.endsWith('.test.mjs')),
  );

const hookCommands = (settings, event) =>
  settings.hooks[event].flatMap((entry) => entry.hooks.map((hook) => hook.command));

test('an empty target gets the bundle minus its tests, the rules file, and the hook block', () => {
  withScratch({}, (dir) => {
    sync({ sourceRoot, targetDir: dir });
    const installed = bundleOf(dir);
    const expected = sourceBundle();
    assert.deepEqual(Object.keys(installed).sort(), Object.keys(expected).sort());
    for (const file of Object.keys(expected)) assert.equal(installed[file], expected[file], file);
    assert.equal(read(dir, `${BUNDLE}/VERSION`), read(sourceRoot, `${BUNDLE}/VERSION`));
    assert.equal(
      read(dir, '.claude/rules/seedling.md'),
      renderRules(read(sourceRoot, `${BUNDLE}/docs/instructions.md`)),
    );
  });
});

test('the hook block equals the Frozen hook block of seedling’s own settings', () => {
  withScratch({}, (dir) => {
    sync({ sourceRoot, targetDir: dir });
    assert.deepEqual(
      JSON.parse(read(dir, '.claude/settings.json')).hooks,
      JSON.parse(read(sourceRoot, '.claude/settings.json')).hooks,
    );
  });
});

test('missing consumer paths are created with their starting content', () => {
  withScratch({}, (dir) => {
    sync({ sourceRoot, targetDir: dir });
    const files = snapshot(dir);
    assert.equal(files['.seed/issues/.gitkeep'], '');
    assert.equal(files['.seed/memory/.gitkeep'], '');
    assert.equal(files['docs/adr/.gitkeep'], '');
    assert.deepEqual(JSON.parse(files['.seed/config.json']), { gate: { steps: [] } });
    assert.equal(files['.seed/.local/.gitignore'], '*\n');
    assert.equal(files['.seed/.gitattributes'], read(sourceRoot, '.seed/.gitattributes'));
    assert.match(files['CONTEXT.md'], /^# Project/);
  });
});

test('an existing Node project keeps every file seedling does not own', () => {
  const project = {
    'package.json': '{\n  "name": "app",\n  "scripts": { "test": "vitest" }\n}\n',
    '.gitignore': 'node_modules\n',
    '.nvmrc': '22\n',
    'CLAUDE.md': '# Mine\n',
    'AGENTS.md': '# Agents\n',
    'src/index.js': 'export {};\n',
  };
  withScratch(project, (dir) => {
    const before = snapshot(dir);
    const report = sync({ sourceRoot, targetDir: dir });
    const after = snapshot(dir);
    for (const [file, content] of Object.entries(project)) assert.equal(after[file], content, file);
    const written = new Set(report.map((line) => line.path));
    for (const file of Object.keys(after)) {
      if (file in before && !OWNED.some((o) => file === o || file.startsWith(`${o}/`))) {
        assert.equal(after[file], before[file], file);
      } else if (!(file in before)) {
        assert.ok(written.has(file), `${file} is not reported`);
      }
    }
  });
});

test('a project without package.json installs the same way', () => {
  withScratch({ 'main.py': 'print(1)\n' }, (dir) => {
    sync({ sourceRoot, targetDir: dir });
    assert.equal(read(dir, 'main.py'), 'print(1)\n');
    assert.equal(read(dir, `${BUNDLE}/VERSION`), read(sourceRoot, `${BUNDLE}/VERSION`));
  });
});

test('a project with its own Skills and hooks keeps them', () => {
  const own = {
    '.claude/skills/mine/SKILL.md': '# mine\n',
    '.claude/settings.json': `${JSON.stringify(
      {
        permissions: { allow: ['Bash(ls)'] },
        hooks: {
          PreToolUse: [
            { matcher: 'Bash', hooks: [{ type: 'command', command: 'node my-guard.mjs' }] },
          ],
          UserPromptSubmit: [{ hooks: [{ type: 'command', command: 'node my-prompt.mjs' }] }],
        },
      },
      null,
      2,
    )}\n`,
  };
  withScratch(own, (dir) => {
    sync({ sourceRoot, targetDir: dir });
    assert.equal(read(dir, '.claude/skills/mine/SKILL.md'), '# mine\n');
    const settings = JSON.parse(read(dir, '.claude/settings.json'));
    assert.deepEqual(settings.permissions, { allow: ['Bash(ls)'] });
    assert.ok(hookCommands(settings, 'PreToolUse').includes('node my-guard.mjs'));
    assert.deepEqual(hookCommands(settings, 'UserPromptSubmit'), ['node my-prompt.mjs']);
    for (const event of Object.keys(JSON.parse(read(sourceRoot, '.claude/settings.json')).hooks)) {
      const ours = hookCommands(settings, event).filter((c) => c.includes('seed.mjs'));
      assert.equal(ours.length, 1, `${event} carries exactly one seedling entry`);
    }
  });
});

test('a stale seedling hook entry is replaced, not duplicated', () => {
  const stale = {
    hooks: {
      Stop: [
        {
          hooks: [
            {
              type: 'command',
              command:
                'node "${CLAUDE_PROJECT_DIR:-.}/.claude/skills/seed/scripts/seed.mjs" hook Stop',
              timeout: 1,
            },
            { type: 'command', command: 'node my-stop.mjs' },
          ],
        },
      ],
    },
  };
  withScratch({ '.claude/settings.json': JSON.stringify(stale) }, (dir) => {
    sync({ sourceRoot, targetDir: dir });
    const settings = JSON.parse(read(dir, '.claude/settings.json'));
    const commands = hookCommands(settings, 'Stop');
    assert.equal(commands.filter((c) => c.includes('seed.mjs')).length, 1);
    assert.ok(commands.includes('node my-stop.mjs'));
    const ours = settings.hooks.Stop.flatMap((e) => e.hooks).find((h) =>
      h.command.includes('seed.mjs'),
    );
    assert.equal(ours.timeout, 300);
  });
});

test('an entry without a hooks array survives and a malformed settings file stops the sync', () => {
  const odd = { hooks: { PreToolUse: [{ command: 'weird' }, { hooks: [] }] } };
  withScratch({ '.claude/settings.json': JSON.stringify(odd) }, (dir) => {
    sync({ sourceRoot, targetDir: dir });
    const entries = JSON.parse(read(dir, '.claude/settings.json')).hooks.PreToolUse;
    assert.deepEqual(entries.slice(1), odd.hooks.PreToolUse);
  });
  for (const malformed of ['null', '{"hooks":{"Stop":{}}}', '{"hooks":[]}']) {
    withScratch({ '.claude/settings.json': malformed }, (dir) => {
      const before = snapshot(dir);
      assert.throws(() => sync({ sourceRoot, targetDir: dir }), /settings\.json/);
      assert.deepEqual(snapshot(dir), before);
    });
  }
});

test('an invalid settings.json stops the sync before anything is written', () => {
  withScratch({ '.claude/settings.json': '{ nope' }, (dir) => {
    const before = snapshot(dir);
    assert.throws(() => sync({ sourceRoot, targetDir: dir }), /settings\.json/);
    assert.deepEqual(snapshot(dir), before);
  });
});

test('existing consumer paths are left byte for byte unchanged', () => {
  const consumer = {
    '.seed/config.json': '{"gate":{"steps":[{"name":"lint","command":"npm run lint"}]}}',
    'CONTEXT.md': '# Mine\n',
    '.seed/.gitattributes': 'mine\n',
    '.seed/.local/.gitignore': 'mine\n',
    '.seed/issues/feature/spec.md': 'spec\n',
    'docs/adr/0001-x.md': 'adr\n',
  };
  withScratch(consumer, (dir) => {
    sync({ sourceRoot, targetDir: dir });
    const after = snapshot(dir);
    for (const [file, content] of Object.entries(consumer))
      assert.equal(after[file], content, file);
    assert.ok(!('.seed/issues/.gitkeep' in after), 'an existing directory gets no .gitkeep');
    assert.ok(!('docs/adr/.gitkeep' in after));
  });
});

test('a second sync changes nothing and reports nothing', () => {
  withScratch({ 'package.json': '{}\n' }, (dir) => {
    const first = sync({ sourceRoot, targetDir: dir });
    assert.ok(first.length > 0);
    const before = snapshot(dir);
    assert.deepEqual(sync({ sourceRoot, targetDir: dir }), []);
    assert.deepEqual(snapshot(dir), before);
  });
});

test('an update replaces edited and removes stale bundle files', () => {
  withScratch({}, (dir) => {
    sync({ sourceRoot, targetDir: dir });
    const expected = sourceBundle();
    const edited = Object.keys(expected).find((file) => file.endsWith('.md'));
    write(dir, `${BUNDLE}/${edited}`, 'edited\n');
    write(dir, `${BUNDLE}/scripts/retired.mjs`, 'old\n');
    const report = sync({ sourceRoot, targetDir: dir });
    assert.deepEqual(
      report.map((line) => `${line.outcome} ${line.path}`).sort(),
      [`wrote ${BUNDLE}/${edited}`, `removed ${BUNDLE}/scripts/retired.mjs`].sort(),
    );
    assert.deepEqual(bundleOf(dir), expected);
  });
});

test('the report holds one line per path written or created', () => {
  withScratch({}, (dir) => {
    const report = sync({ sourceRoot, targetDir: dir });
    const paths = report.map((line) => line.path);
    assert.equal(new Set(paths).size, paths.length);
    assert.ok(paths.includes('.claude/rules/seedling.md'));
    assert.ok(paths.includes('.claude/settings.json'));
    assert.ok(paths.includes('.seed/config.json'));
    const lines = formatReport(report).split('\n');
    assert.equal(lines.length, report.length);
    assert.match(lines[0], /^(wrote|created|removed) {1,}\S/);
    assert.equal(formatReport([]), 'Already up to date.');
  });
});

test('syncing seedling’s own repository skips the bundle and writes the rules and hook block', () => {
  const root = scratch();
  try {
    cpSync(path.join(sourceRoot, BUNDLE), path.join(root, BUNDLE), { recursive: true });
    const before = snapshot(root, BUNDLE);
    sync({ sourceRoot: root, targetDir: root });
    assert.deepEqual(snapshot(root, BUNDLE), before, 'the bundle, tests included, is untouched');
    assert.ok(read(root, '.claude/rules/seedling.md').includes('Seedling instructions'));
    assert.ok(JSON.parse(read(root, '.claude/settings.json')).hooks.Stop);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('the package version is the bundle version', () => {
  const pkg = JSON.parse(read(sourceRoot, 'package.json'));
  assert.equal(`v${pkg.version}`, read(sourceRoot, `${BUNDLE}/VERSION`).trim());
});

test('the package ships only the bin entry and the bundle, with no lifecycle script', () => {
  const pkg = JSON.parse(read(sourceRoot, 'package.json'));
  const lifecycle = ['preinstall', 'install', 'postinstall', 'prepare', 'prepublish', 'prepack'];
  assert.deepEqual(
    lifecycle.filter((name) => name in (pkg.scripts ?? {})),
    [],
  );
  const [{ files }] = JSON.parse(
    execSync('npm pack --dry-run --json --ignore-scripts', {
      cwd: sourceRoot,
      encoding: 'utf8',
    }),
  );
  const shipped = files.map((file) => file.path);
  const stray = shipped.filter(
    (file) =>
      file !== 'package.json' &&
      !file.startsWith(`${BUNDLE}/`) &&
      !file.startsWith('bin/') &&
      !/^(LICEN[CS]E|README)/i.test(file),
  );
  assert.deepEqual(stray, []);
  assert.ok(shipped.includes('bin/seedling.mjs'));
  assert.ok(shipped.includes('bin/sync.mjs'));
  assert.ok(!shipped.some((file) => file.startsWith('bin/') && file.endsWith('.test.mjs')));
  assert.ok(shipped.includes(`${BUNDLE}/scripts/seed.mjs`));
});

const underPrefix = (tree, prefix) =>
  Object.keys(tree).filter((file) => file === prefix || file.startsWith(`${prefix}/`));

test('host flags pick the hosts, and no flag means --claude', () => {
  assert.deepEqual(parseHostFlags([]), ['claude']);
  assert.deepEqual(parseHostFlags(['--claude']), ['claude']);
  assert.deepEqual(parseHostFlags(['--pi']), ['pi']);
  assert.deepEqual(parseHostFlags(['--google']), ['google']);
  assert.deepEqual(parseHostFlags(['--claude', '--pi']), ['claude', 'pi']);
  assert.deepEqual(parseHostFlags(['--claude', '--google']), ['claude', 'google']);
  assert.deepEqual(parseHostFlags(['--pi', '--claude', '--google', '--pi']), [
    'pi',
    'claude',
    'google',
  ]);
});

test('an unknown flag or argument is refused with the valid flags named', () => {
  for (const args of [['--cursor'], ['--pi', '--bogus'], ['pi'], ['google']]) {
    assert.throws(() => parseHostFlags(args), /--claude.*--pi.*--google/, args.join(' '));
  }
});

test('--claude writes the tree no flag writes, and nothing under .pi', () => {
  const plain = withScratch({ 'package.json': '{}\n' }, (dir) => {
    sync({ sourceRoot, targetDir: dir });
    return snapshot(dir);
  });
  withScratch({ 'package.json': '{}\n' }, (dir) => {
    sync({ sourceRoot, targetDir: dir, hosts: ['claude'] });
    assert.deepEqual(snapshot(dir), plain);
    assert.deepEqual(underPrefix(plain, '.pi'), []);
  });
});

const consumerPaths = () =>
  withScratch({}, (dir) => {
    sync({ sourceRoot, targetDir: dir });
    return Object.keys(snapshot(dir)).filter((file) => !file.startsWith('.claude/'));
  });

test('--pi writes exactly the pi bundle copy, the rules file, the shim entry, and the shared consumer paths', () => {
  withScratch({}, (dir) => {
    sync({ sourceRoot, targetDir: dir, hosts: ['pi'] });
    const bundle = Object.keys(sourceBundle()).map((file) => `${PI_BUNDLE}/${file}`);
    assert.deepEqual(
      Object.keys(snapshot(dir)).sort(),
      [...bundle, PI_RULES, PI_SHIM, ...consumerPaths()].sort(),
    );
    assert.equal(read(dir, `${PI_BUNDLE}/VERSION`), read(sourceRoot, `${BUNDLE}/VERSION`));
  });
});

test('the discovered pi entry loads the bundle shim and an update restores it', () => {
  withScratch({}, (dir) => {
    const report = sync({ sourceRoot, targetDir: dir, hosts: ['pi'] });
    assert.match(
      read(dir, PI_SHIM),
      /import \{ createBashTool \} from '@earendil-works\/pi-coding-agent'/,
    );
    assert.match(read(dir, PI_SHIM), /from '\.\.\/\.\.\/skills\/seed\/scripts\/pi\/shim\.mjs'/);
    assert.match(read(dir, PI_SHIM), /registerShim\(pi, \{ createBashTool \}\)/);
    assert.ok(existsSync(path.join(dir, PI_BUNDLE, 'scripts/pi/shim.mjs')));
    assert.ok(report.some((line) => line.path === PI_SHIM));
    write(dir, PI_SHIM, 'edited');
    assert.deepEqual(sync({ sourceRoot, targetDir: dir, hosts: ['pi'] }), [
      { outcome: 'wrote', path: PI_SHIM },
    ]);
    assert.deepEqual(sync({ sourceRoot, targetDir: dir, hosts: ['pi'] }), []);
  });
});

test('the pi copy leaves out seedling’s test files', () => {
  withScratch({}, (dir) => {
    sync({ sourceRoot, targetDir: dir, hosts: ['pi'] });
    assert.deepEqual(
      Object.keys(snapshot(dir, PI_BUNDLE)).filter((file) => file.endsWith('.test.mjs')),
      [],
    );
  });
});

test('--claude --pi writes both hosts, and the pi rewrite leaves the .claude copy as the source', () => {
  const config = '{"docs":{"architecture":"docs/architecture.md"}}\n';
  withScratch(
    { '.seed/config.json': config, 'docs/architecture.md': '# Consumer architecture\n' },
    (dir) => {
      sync({ sourceRoot, targetDir: dir, hosts: ['claude', 'pi'] });
      assert.deepEqual(bundleOf(dir), sourceBundle());
      assert.deepEqual(
        Object.keys(bundleOf(dir, PI_BUNDLE)).sort(),
        Object.keys(sourceBundle()).sort(),
      );
      assert.ok('.claude/settings.json' in snapshot(dir));
      assert.ok(PI_RULES in snapshot(dir));
      assert.equal(read(dir, '.seed/config.json'), config);
      assert.equal(read(dir, 'docs/architecture.md'), '# Consumer architecture\n');
      assert.equal(existsSync(path.join(dir, 'ARCHITECTURE.md')), false);
      for (const [rules, bundle] of [
        ['.claude/rules/seedling.md', '.claude/skills/seed'],
        [PI_RULES, PI_BUNDLE],
      ]) {
        assert.ok(read(dir, rules).includes(`${bundle}/docs/architecture-document.md`));
        const rule = read(dir, `${bundle}/docs/architecture-document.md`);
        assert.match(rule, /resolve `docs\.architecture` from `\.seed\/config\.json`/);
        assert.match(rule, /configured file is missing.*configuration error/);
      }
    },
  );
});

test('a --pi-only install names no .claude path in any file', () => {
  withScratch({}, (dir) => {
    sync({ sourceRoot, targetDir: dir, hosts: ['pi'] });
    const strays = Object.entries(snapshot(dir))
      .filter(([, content]) => content.includes('.claude'))
      .map(([file]) => file);
    assert.deepEqual(strays, []);
  });
});

test('the pi rewrite leaves every file that names no .claude path as the source has it', () => {
  withScratch({}, (dir) => {
    sync({ sourceRoot, targetDir: dir, hosts: ['pi'] });
    const installed = bundleOf(dir, PI_BUNDLE);
    for (const [file, content] of Object.entries(sourceBundle())) {
      if (!content.includes('.claude')) assert.equal(installed[file], content, file);
    }
  });
});

test('the pi copy points bundle paths at .pi/skills/seed, in docs and in code', () => {
  withScratch({}, (dir) => {
    sync({ sourceRoot, targetDir: dir, hosts: ['pi'] });
    const installed = bundleOf(dir, PI_BUNDLE);
    assert.match(installed['reference/implement.md'], /\.pi\/skills\/seed\/docs\//);
    assert.match(installed['scripts/hooks/hook.mjs'], /\.pi\/skills\/seed/);
  });
});

test('the pi rules file is the rules the Claude file carries, with pi paths', () => {
  withScratch({}, (dir) => {
    sync({ sourceRoot, targetDir: dir, hosts: ['claude', 'pi'] });
    const claude = read(dir, '.claude/rules/seedling.md');
    assert.equal(read(dir, PI_RULES), claude.replaceAll('.claude/skills/seed', '.pi/skills/seed'));
    assert.match(read(dir, PI_RULES), /node \.pi\/skills\/seed\/scripts\/seed\.mjs start/);
  });
});

test('--pi leaves the consumer’s own .pi files and instruction files alone, and a second run changes nothing', () => {
  const own = {
    '.pi/settings.json': '{"theme":"dark"}\n',
    '.pi/extensions/mine.ts': 'export default {};\n',
    '.pi/skills/mine/SKILL.md': '# mine\n',
    'AGENTS.md': '# Agents\n',
    'CLAUDE.md': '# Mine\n',
  };
  withScratch(own, (dir) => {
    const first = sync({ sourceRoot, targetDir: dir, hosts: ['pi'] });
    const files = snapshot(dir);
    for (const [file, content] of Object.entries(own)) assert.equal(files[file], content, file);
    assert.ok(first.length > 0);
    assert.deepEqual(sync({ sourceRoot, targetDir: dir, hosts: ['pi'] }), []);
    assert.deepEqual(snapshot(dir), files);
  });
});

test('a pi update replaces the bundle copy wholesale and reports the pi paths', () => {
  withScratch({}, (dir) => {
    sync({ sourceRoot, targetDir: dir, hosts: ['pi'] });
    const expected = bundleOf(dir, PI_BUNDLE);
    const edited = Object.keys(expected).find((file) => file.endsWith('.md'));
    write(dir, `${PI_BUNDLE}/${edited}`, 'edited\n');
    write(dir, `${PI_BUNDLE}/scripts/retired.mjs`, 'old\n');
    write(dir, PI_RULES, 'edited\n');
    const report = sync({ sourceRoot, targetDir: dir, hosts: ['pi'] });
    assert.deepEqual(
      report.map((line) => `${line.outcome} ${line.path}`).sort(),
      [
        `wrote ${PI_BUNDLE}/${edited}`,
        `removed ${PI_BUNDLE}/scripts/retired.mjs`,
        `wrote ${PI_RULES}`,
      ].sort(),
    );
    assert.deepEqual(bundleOf(dir, PI_BUNDLE), expected);
  });
});

test('the command takes host flags, and an unknown flag writes nothing', () => {
  const entry = path.join(sourceRoot, 'bin', 'seedling.mjs');
  withScratch({ 'a.txt': 'a\n' }, (dir) => {
    execFileSync('git', ['init', '-q'], { cwd: dir });
    execFileSync('node', [entry, 'sync', '--pi'], { cwd: dir });
    assert.ok(existsSync(path.join(dir, PI_BUNDLE, 'VERSION')));
    assert.ok(!existsSync(path.join(dir, '.claude')));
  });
  withScratch({ 'a.txt': 'a\n' }, (dir) => {
    execFileSync('git', ['init', '-q'], { cwd: dir });
    const before = snapshot(dir);
    let failure;
    try {
      execFileSync('node', [entry, 'sync', '--bogus'], { cwd: dir, stdio: 'pipe' });
    } catch (error) {
      failure = error;
    }
    assert.ok(failure, 'the command fails');
    assert.notEqual(failure.status, 0);
    assert.match(String(failure.stderr), /--claude.*--pi/);
    assert.deepEqual(
      Object.keys(snapshot(dir)).filter((file) => !file.startsWith('.git/')),
      Object.keys(before).filter((file) => !file.startsWith('.git/')),
    );
  });
});

test('the command installs at the git root when run from a subdirectory', () => {
  withScratch({ 'sub/.keep': '' }, (dir) => {
    execFileSync('git', ['init', '-q'], { cwd: dir });
    execFileSync('node', [path.join(sourceRoot, 'bin', 'seedling.mjs'), 'sync'], {
      cwd: path.join(dir, 'sub'),
    });
    assert.ok(existsSync(path.join(dir, BUNDLE, 'VERSION')));
    assert.ok(!existsSync(path.join(dir, 'sub', '.claude')));
  });
});

test('--google writes the .agents bundle copy, always_on rules, hooks.json, and shared consumer paths', () => {
  withScratch({}, (dir) => {
    sync({ sourceRoot, targetDir: dir, hosts: ['google'] });
    const bundle = Object.keys(sourceBundle()).map((file) => `${GOOGLE_BUNDLE}/${file}`);
    assert.deepEqual(
      Object.keys(snapshot(dir)).sort(),
      [...bundle, GOOGLE_RULES, GOOGLE_HOOKS, ...consumerPaths()].sort(),
    );
    assert.equal(read(dir, `${GOOGLE_BUNDLE}/VERSION`), read(sourceRoot, `${BUNDLE}/VERSION`));
    assert.deepEqual(underPrefix(snapshot(dir), '.claude'), []);
    assert.deepEqual(underPrefix(snapshot(dir), '.pi'), []);
  });
});

test('a --google-only install names no .claude path in any file and includes Antigravity rule frontmatter', () => {
  withScratch({}, (dir) => {
    sync({ sourceRoot, targetDir: dir, hosts: ['google'] });
    const files = snapshot(dir);
    const strays = Object.entries(files)
      .filter(([, content]) => content.includes('.claude'))
      .map(([file]) => file);
    assert.deepEqual(strays, []);
    assert.match(files[GOOGLE_RULES], /^---\ntrigger: always_on\ndescription: /);
    assert.match(files[GOOGLE_RULES], /node \.agents\/skills\/seed\/scripts\/seed\.mjs start/);
    assert.match(files[`${GOOGLE_BUNDLE}/scripts/google/hook.mjs`], /\.agents\/skills\/seed/);

    const expectedRules = files[GOOGLE_RULES];
    execFileSync('node', [path.join(dir, GOOGLE_BUNDLE, 'scripts', 'seed.mjs'), 'rules'], {
      cwd: dir,
    });
    assert.equal(read(dir, GOOGLE_RULES), expectedRules);
  });
});

test('--google merges only its seedling entry in .agents/hooks.json, keeps user files, and rejects invalid hooks.json', () => {
  const own = {
    '.agents/skills/mine/SKILL.md': '# mine\n',
    '.agents/rules/mine.md': '---\ntrigger: always_on\n---\n# mine\n',
    '.agents/hooks.json': `${JSON.stringify(
      {
        'my-linter': {
          PostToolUse: [
            { matcher: 'run_command', hooks: [{ type: 'command', command: 'echo hi' }] },
          ],
        },
        seedling: { Stop: [{ type: 'command', command: 'stale' }] },
      },
      null,
      2,
    )}\n`,
    'AGENTS.md': '# Mine\n',
    'GEMINI.md': '# Gemini\n',
  };
  withScratch(own, (dir) => {
    sync({ sourceRoot, targetDir: dir, hosts: ['google'] });
    const hooks = JSON.parse(read(dir, GOOGLE_HOOKS));
    assert.deepEqual(hooks['my-linter'], JSON.parse(own['.agents/hooks.json'])['my-linter']);
    assert.deepEqual(Object.keys(hooks.seedling).sort(), [
      'PostToolUse',
      'PreToolUse',
      'SessionStart',
      'Stop',
    ]);
    assert.equal(
      hooks.seedling.SessionStart[0].command,
      'node ./skills/seed/scripts/seed.mjs google-hook SessionStart',
    );
    assert.equal(read(dir, '.agents/skills/mine/SKILL.md'), '# mine\n');
    assert.equal(read(dir, 'AGENTS.md'), '# Mine\n');
    assert.equal(read(dir, 'GEMINI.md'), '# Gemini\n');
    assert.deepEqual(sync({ sourceRoot, targetDir: dir, hosts: ['google'] }), []);
  });

  for (const malformed of ['{ nope', 'null', '[]']) {
    withScratch({ '.agents/hooks.json': malformed }, (dir) => {
      const before = snapshot(dir);
      assert.throws(() => sync({ sourceRoot, targetDir: dir, hosts: ['google'] }), /hooks\.json/);
      assert.deepEqual(snapshot(dir), before);
    });
  }
});

test('the installed .agents/hooks.json commands run from .agents/ and enforce PreToolUse and Stop', () => {
  withScratch({}, (dir) => {
    execFileSync('git', ['init', '-q'], { cwd: dir });
    sync({ sourceRoot, targetDir: dir, hosts: ['google'] });
    const hooks = JSON.parse(read(dir, GOOGLE_HOOKS)).seedling;
    const agentsDir = path.join(dir, '.agents');

    const preOut = execSync(hooks.PreToolUse[0].hooks[0].command, {
      cwd: agentsDir,
      input: JSON.stringify({
        hookEventName: 'PreToolUse',
        conversationId: 'c1',
        rootConversationId: 'c1',
        cwd: dir,
        workspacePaths: [dir],
        toolCall: {
          id: 't1',
          name: 'edit_file',
          args: { Path: path.join(dir, '.env'), Target: 'A', Replacement: 'B' },
        },
      }),
      encoding: 'utf8',
    });
    assert.equal(JSON.parse(preOut).decision, 'deny');

    const stopOut = execSync(hooks.Stop[0].command, {
      cwd: agentsDir,
      input: JSON.stringify({
        hookEventName: 'Stop',
        conversationId: 'c1',
        rootConversationId: 'c1',
        cwd: dir,
        workspacePaths: [dir],
        executionNum: 0,
        terminationReason: 'NO_TOOL_CALL',
        fullyIdle: true,
        continuationActive: false,
      }),
      encoding: 'utf8',
    });
    assert.deepEqual(JSON.parse(stopOut), { decision: 'allow' });
  });
});

test('--claude --google writes both hosts and CLI sync --google installs at the git root', () => {
  withScratch({}, (dir) => {
    sync({ sourceRoot, targetDir: dir, hosts: ['claude', 'google'] });
    assert.ok(existsSync(path.join(dir, BUNDLE, 'VERSION')));
    assert.ok(existsSync(path.join(dir, GOOGLE_BUNDLE, 'VERSION')));
    assert.ok(existsSync(path.join(dir, '.claude/settings.json')));
    assert.ok(existsSync(path.join(dir, GOOGLE_HOOKS)));
  });

  withScratch({ 'a.txt': 'a\n' }, (dir) => {
    execFileSync('git', ['init', '-q'], { cwd: dir });
    execFileSync('node', [path.join(sourceRoot, 'bin', 'seedling.mjs'), 'sync', '--google'], {
      cwd: dir,
    });
    assert.ok(existsSync(path.join(dir, GOOGLE_BUNDLE, 'VERSION')));
    assert.ok(existsSync(path.join(dir, GOOGLE_HOOKS)));
    assert.ok(!existsSync(path.join(dir, '.claude')));
  });
});
