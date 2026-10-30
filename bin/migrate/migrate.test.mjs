import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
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
import { sync } from '../sync.mjs';
import { migrate } from './migrate.mjs';

const FIXTURE = path.join(import.meta.dirname, 'v4.1.1-consumer.tgz');
const BUNDLE = '.claude/skills/seed';
const HOOK_EVENTS = 5;
const sourceRoot = path.resolve(import.meta.dirname, '..', '..');

function commitAll(dir, message) {
  git(dir, 'add', '-A');
  git(
    dir,
    '-c',
    'user.name=t',
    '-c',
    'user.email=t@t',
    'commit',
    '-q',
    '--allow-empty',
    '-m',
    message,
  );
}

const git = (dir, ...args) => execFileSync('git', args, { cwd: dir, encoding: 'utf8' });

// `apply` from v4.1.1 into an empty project, committed once; each test works on a copy.
const template = mkdtempSync(path.join(tmpdir(), 'seedling-migrate-template-'));
execFileSync('tar', ['-xzf', '-', '-C', template], { input: readFileSync(FIXTURE) });
git(template, 'init', '-q');
commitAll(template, 'v4 consumer');
after(() => rmSync(template, { recursive: true, force: true }));

function v4Consumer(customise = () => {}) {
  const dir = mkdtempSync(path.join(tmpdir(), 'seedling-migrate-'));
  cpSync(template, dir, { recursive: true });
  customise(dir);
  commitAll(dir, 'customised');
  return dir;
}

function withConsumer(customise, run) {
  const dir = v4Consumer(customise);
  return Promise.resolve(run(dir)).finally(() => rmSync(dir, { recursive: true, force: true }));
}

function write(dir, file, content) {
  mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
  writeFileSync(path.join(dir, file), content);
}

const read = (dir, file) => readFileSync(path.join(dir, file), 'utf8');
const readJson = (dir, file) => JSON.parse(read(dir, file));

function snapshot(dir, prefix = '') {
  const files = {};
  for (const entry of readdirSync(path.join(dir, prefix), { withFileTypes: true })) {
    if (entry.name === '.git' && !prefix) continue;
    const relative = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (entry.isDirectory()) Object.assign(files, snapshot(dir, relative));
    else files[relative] = readFileSync(path.join(dir, relative), 'utf8');
  }
  return files;
}

const outcomes = (report, outcome) =>
  report.filter((line) => line.outcome === outcome).map((line) => line.path);

const editFile = (file, edit) => (dir) => write(dir, file, edit(read(dir, file)));

test('the fixture is a v4.1.1 consumer', async () => {
  await withConsumer(undefined, (dir) => {
    assert.equal(readJson(dir, '.seedling/version').ref, 'v4.1.1');
    assert.ok(existsSync(path.join(dir, '.seed/scripts/seed-close.mjs')));
  });
});

test('a dry run prints the plan and leaves the tree untouched', async () => {
  await withConsumer(undefined, async (dir) => {
    const before = snapshot(dir);
    const { report } = await migrate({ targetDir: dir, write: false });
    assert.deepEqual(snapshot(dir), before);
    assert.ok(outcomes(report, 'removed').includes('.seed/scripts/seed-close.mjs'));
    assert.ok(outcomes(report, 'removed').includes('.claude/skills/tdd'));
    assert.ok(report.some((line) => line.outcome === 'sync'));
  });
});

test('--write refuses an unclean working tree and changes nothing', async () => {
  await withConsumer(undefined, async (dir) => {
    write(dir, 'notes.txt', 'unsaved\n');
    const before = snapshot(dir);
    await assert.rejects(migrate({ targetDir: dir, write: true }), /uncommitted/);
    assert.deepEqual(snapshot(dir), before);
  });
});

test('--write deletes unedited harness files and keeps edited ones as Orphaned', async () => {
  const edited = '.claude/hooks/env-block.mjs';
  await withConsumer(
    editFile(edited, (text) => `${text}\n// mine\n`),
    async (dir) => {
      const { report } = await migrate({ targetDir: dir, write: true });
      assert.ok(!existsSync(path.join(dir, '.seed/scripts/seed-close.mjs')));
      assert.ok(!existsSync(path.join(dir, '.claude/hooks/lib/quality-gate-runner.mjs')));
      assert.ok(!existsSync(path.join(dir, '.seed/agents')));
      assert.ok(existsSync(path.join(dir, edited)));
      assert.ok(read(dir, edited).includes('// mine'));
      assert.deepEqual(outcomes(report, 'orphaned'), [edited]);
    },
  );
});

const GATE_STEPS_FILE = '.claude/hooks/lib/quality-gate-steps.mjs';
const withGateStep = (step) =>
  editFile(GATE_STEPS_FILE, (text) =>
    text.replace(
      "{ name: 'lint', command: 'npm run lint' },",
      `{ name: 'lint', command: 'npm run lint' },\n  ${JSON.stringify(step)},`,
    ),
  );
const gateStepNames = (dir) => readJson(dir, '.seed/config.json').gate.steps.map((s) => s.name);

test('a customised quality-gate-steps.mjs becomes Consumer config without seedling’s steps', async () => {
  const typecheck = { name: 'typecheck', command: 'npm run typecheck' };
  await withConsumer(withGateStep(typecheck), async (dir) => {
    await migrate({ targetDir: dir, write: true });
    assert.deepEqual(gateStepNames(dir), ['lint', 'typecheck']);
    assert.ok(!existsSync(path.join(dir, GATE_STEPS_FILE)));
  });
});

test('a gate step that runs the consumer’s own hook script stays', async () => {
  const scan = { name: 'scan', command: 'node .claude/hooks/lib/my-scan.mjs' };
  await withConsumer(withGateStep(scan), async (dir) => {
    await migrate({ targetDir: dir, write: true });
    assert.deepEqual(gateStepNames(dir), ['lint', 'scan']);
  });
});

test('a gate step is dropped when it runs a removed script, matched as a whole word', async () => {
  const customise = (dir) => {
    withGateStep({ name: 'db', command: 'npm run setup:db' })(dir);
    withGateStep({ name: 'chain', command: 'npm test && npm run seed:validate' })(dir);
  };
  await withConsumer(customise, async (dir) => {
    await migrate({ targetDir: dir, write: true });
    assert.deepEqual(gateStepNames(dir), ['lint', 'db']);
  });
});

test('an existing Consumer config keeps the gate steps file for a hand move', async () => {
  const customise = (dir) => write(dir, '.seed/config.json', '{"gate":{"steps":[]}}\n');
  await withConsumer(customise, async (dir) => {
    const { report } = await migrate({ targetDir: dir, write: true });
    assert.ok(existsSync(path.join(dir, GATE_STEPS_FILE)));
    assert.equal(read(dir, '.seed/config.json'), '{"gate":{"steps":[]}}\n');
    assert.deepEqual(outcomes(report, 'orphaned'), [GATE_STEPS_FILE]);
  });
});

test('the report flags what migrate cannot move for the consumer', async () => {
  const customise = (dir) => {
    editFile('scripts/setup-steps.mjs', (text) => `${text}\n// mine\n`)(dir);
    write(dir, '.seedling/conflicts/CLAUDE.md', 'conflict\n');
    write(dir, '.seed/.sessions.json', '{}\n');
    write(dir, '.seed/.local/sessions.json', '{"kept":1}\n');
  };
  await withConsumer(customise, async (dir) => {
    const { report } = await migrate({ targetDir: dir, write: true });
    const reviewed = outcomes(report, 'review');
    assert.ok(reviewed.includes('scripts/setup-steps.mjs'));
    assert.ok(reviewed.includes('.seed/.sessions.json'));
    assert.ok(outcomes(report, 'removed').includes('.seedling/conflicts'));
    assert.equal(read(dir, '.seed/.local/sessions.json'), '{"kept":1}\n');
    assert.ok(existsSync(path.join(dir, '.seed/.sessions.json')));
  });
});

test('consumer code that imports a removed v4 module is flagged', async () => {
  const customise = (dir) => {
    write(dir, '.claude/hooks/my-gate.mjs', "import './lib/run-quality-gate.mjs';\n");
    write(dir, '.claude/hooks/lib/my-gate.test.mjs', "import '../env-block.mjs';\n");
    write(dir, '.claude/hooks/unrelated.mjs', "import './lib/mine.mjs';\n");
  };
  await withConsumer(customise, async (dir) => {
    const { report } = await migrate({ targetDir: dir, write: false });
    const reviewed = outcomes(report, 'review');
    assert.ok(reviewed.includes('.claude/hooks/my-gate.mjs'));
    assert.ok(!reviewed.includes('.claude/hooks/unrelated.mjs'));
    assert.ok(reviewed.some((entry) => /^1 test file/.test(entry)));
  });
});

test('files keep their trailing newline and indentation', async () => {
  const customise = (dir) => {
    write(
      dir,
      '.gitignore',
      `node_modules/\n${read(dir, '.gitignore').split('\n').slice(0, 3).join('\n')}\n`,
    );
    const settings = readJson(dir, '.claude/settings.json');
    write(dir, '.claude/settings.json', `${JSON.stringify(settings, null, 4)}\n`);
  };
  await withConsumer(customise, async (dir) => {
    await migrate({ targetDir: dir, write: true });
    assert.ok(read(dir, '.gitignore').endsWith('\n'));
    assert.match(read(dir, '.claude/settings.json'), /^ {4}"/m);
  });
});

test('package.json loses only unchanged seedling scripts and keeps devDependencies', async () => {
  const editScript = (dir) => {
    const pkg = readJson(dir, 'package.json');
    pkg.scripts['seed:ui'] = 'node my-ui.mjs';
    write(dir, 'package.json', `${JSON.stringify(pkg, null, 2)}\n`);
  };
  await withConsumer(editScript, async (dir) => {
    const before = readJson(dir, 'package.json');
    const { report } = await migrate({ targetDir: dir, write: true });
    const after = readJson(dir, 'package.json');
    assert.deepEqual(Object.keys(after.scripts).sort(), [
      'format',
      'format:check',
      'lint',
      'seed:ui',
      'test',
      'typecheck',
    ]);
    assert.deepEqual(after.devDependencies, before.devDependencies);
    assert.ok(report.some((line) => line.outcome === 'review' && /eslint/.test(line.path)));
  });
});

test('settings.json holds the Frozen hook block and the consumer’s own hooks', async () => {
  const addOwnHook = (dir) => {
    const settings = readJson(dir, '.claude/settings.json');
    settings.hooks.PreToolUse.push({
      matcher: 'Bash',
      hooks: [{ type: 'command', command: 'node my-guard.mjs' }],
    });
    settings.permissions = { allow: ['Bash(ls)'] };
    write(dir, '.claude/settings.json', `${JSON.stringify(settings, null, 2)}\n`);
  };
  await withConsumer(addOwnHook, async (dir) => {
    await migrate({ targetDir: dir, write: true });
    const settings = readJson(dir, '.claude/settings.json');
    const commands = Object.values(settings.hooks)
      .flat()
      .flatMap((entry) => entry.hooks.map((hook) => hook.command));
    assert.ok(commands.includes('node my-guard.mjs'));
    assert.deepEqual(settings.permissions, { allow: ['Bash(ls)'] });
    assert.ok(commands.every((command) => !command.includes('.claude/hooks/')));
    assert.equal(commands.filter((command) => command.includes('seed.mjs')).length, HOOK_EVENTS);
  });
});

test('.gitignore loses only seedling’s tracker lines', async () => {
  await withConsumer(undefined, async (dir) => {
    const before = read(dir, '.gitignore').split('\n');
    await migrate({ targetDir: dir, write: true });
    const after = read(dir, '.gitignore');
    for (const gone of ['.seedling/conflicts', 'INDEX.md', '.sessions.json', '.gate-cache.json']) {
      assert.ok(!after.includes(gone), gone);
    }
    for (const kept of ['node_modules/', '/.env', '*.tsbuildinfo', '.DS_Store']) {
      assert.ok(after.split('\n').includes(kept), kept);
    }
    assert.ok(before.length > after.split('\n').length);
  });
});

test('bundled Skills go, edited ones stay, departing ones are handed over, own ones are untouched', async () => {
  const customise = (dir) => {
    write(dir, '.claude/skills/mine/SKILL.md', '# mine\n');
    editFile('.claude/skills/grilling/SKILL.md', (text) => `${text}\nmine\n`)(dir);
  };
  await withConsumer(customise, async (dir) => {
    const { report } = await migrate({ targetDir: dir, write: true });
    for (const gone of ['tdd', 'wayfinder', 'implement', 'LICENSE']) {
      assert.ok(!existsSync(path.join(dir, '.claude/skills', gone)), gone);
    }
    assert.equal(read(dir, '.claude/skills/mine/SKILL.md'), '# mine\n');
    assert.deepEqual(outcomes(report, 'orphaned'), ['.claude/skills/grilling']);
    assert.ok(read(dir, '.claude/skills/grilling/SKILL.md').includes('mine'));
    assert.ok(existsSync(path.join(dir, '.claude/skills/mcp-builder/SKILL.md')));
    assert.ok(outcomes(report, 'handed-over').includes('.claude/skills/mcp-builder'));
    assert.ok(!outcomes(report, 'removed').includes('.claude/skills/mcp-builder'));
  });
});

test('local state moves into .seed/.local', async () => {
  const customise = (dir) => {
    write(dir, '.seed/.sessions.json', '{"a":1}\n');
    write(dir, '.seed/.gate-cache.json', '{"b":2}\n');
  };
  await withConsumer(customise, async (dir) => {
    await migrate({ targetDir: dir, write: true });
    assert.equal(read(dir, '.seed/.local/sessions.json'), '{"a":1}\n');
    assert.equal(read(dir, '.seed/.local/gate-cache.json'), '{"b":2}\n');
    assert.ok(!existsSync(path.join(dir, '.seed/.sessions.json')));
  });
});

test('the result matches a fresh sync, .seedling is gone, and a second run changes nothing', async () => {
  await withConsumer(undefined, async (dir) => {
    await migrate({ targetDir: dir, write: true });
    assert.ok(!existsSync(path.join(dir, '.seedling')));

    const fresh = mkdtempSync(path.join(tmpdir(), 'seedling-fresh-'));
    try {
      sync({ sourceRoot, targetDir: fresh });
      const migrated = snapshot(dir);
      for (const [file, content] of Object.entries(snapshot(fresh))) {
        if (file.startsWith(`${BUNDLE}/`) || file === '.claude/rules/seedling.md') {
          assert.equal(migrated[file], content, file);
        } else if (!file.endsWith('.gitkeep')) {
          assert.ok(file in migrated, `${file} is missing after migrate`);
        }
      }
      assert.deepEqual(
        readJson(dir, '.claude/settings.json').hooks,
        readJson(fresh, '.claude/settings.json').hooks,
      );
    } finally {
      rmSync(fresh, { recursive: true, force: true });
    }

    commitAll(dir, 'migrated');
    const settled = snapshot(dir);
    const { report } = await migrate({ targetDir: dir, write: true });
    assert.deepEqual(snapshot(dir), settled);
    assert.deepEqual(report, []);
    assert.equal(git(dir, 'status', '--porcelain'), '');
  });
});

test('the migrated project runs the bundle', async () => {
  await withConsumer(undefined, async (dir) => {
    await migrate({ targetDir: dir, write: true });
    const out = execFileSync('node', [path.join(dir, BUNDLE, 'scripts/seed.mjs'), 'validate'], {
      cwd: dir,
      encoding: 'utf8',
    });
    assert.match(out, /validated/);
  });
});
