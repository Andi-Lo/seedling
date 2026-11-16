/* eslint-disable */
// Every command through the one entry point, from a scratch repository's main worktree and from
// a linked worktree of it (seed-bundle spec, seam 2).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { existsSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import {
  TICKET,
  cleanup,
  git,
  makeRepo,
  run,
  runExpectingFailure,
  seedEntry,
} from './tracker/start/ritual-fixture.integration.test.mjs';

const LOCATIONS = {
  'the main worktree': (repo) => repo,
  'a linked worktree': (repo) => {
    const worktree = `${repo}-worktree`;
    git(['worktree', 'add', '-b', 'feature', worktree], repo);
    return realpathSync.native(worktree);
  },
};

function inEachLocation(name, body) {
  for (const [where, enter] of Object.entries(LOCATIONS)) {
    test(`${name}, from ${where}`, () => {
      const repo = makeRepo();
      const cwd = enter(repo);
      try {
        body(cwd);
      } finally {
        if (cwd !== repo) cleanup(cwd);
        cleanup(repo);
      }
    });
  }
}

function read(cwd, relative) {
  return readFileSync(path.join(cwd, relative), 'utf8');
}

test('an unknown command prints the command list and exits non-zero', () => {
  const repo = makeRepo();
  try {
    assert.match(runExpectingFailure('nope', [], repo), /unknown command: nope[\s\S]*start, close/);
  } finally {
    cleanup(repo);
  }
});

inEachLocation('start claims and close commits', (cwd) => {
  assert.match(run('start', [TICKET], cwd), /Claimed/);
  assert.match(read(cwd, TICKET), /^Status: claimed$/m);
  run('close', [TICKET], cwd);
  assert.match(read(cwd, TICKET), /^Status: done$/m);
  assert.match(git(['log', '-1', '--format=%B'], cwd), new RegExp(`Ticket: ${TICKET}`));
});

inEachLocation('new-issue writes the next numbered Issue', (cwd) => {
  run('new-issue', ['demo', 'Another thing'], cwd);
  assert.ok(existsSync(path.join(cwd, '.seed/issues/demo/issues/02-another-thing.md')));
});

inEachLocation('draft writes a draft', (cwd) => {
  assert.match(run('draft', ['A rough idea'], cwd), /drafts/);
});

inEachLocation('validate passes a well-formed tracker', (cwd) => {
  run('validate', ['--strict'], cwd);
});

inEachLocation('index writes INDEX.md into local state, ignored by git', (cwd) => {
  run('index', [], cwd);
  assert.match(read(cwd, '.seed/.local/INDEX.md'), /demo/);
  assert.equal(read(cwd, '.seed/.local/.gitignore'), '*\n');
  assert.equal(git(['status', '--porcelain', '--', '.seed/.local'], cwd), '');
});

inEachLocation('memory-state switches the state and remember appends a lesson', (cwd) => {
  const entry = path.join(cwd, 'entry.json');
  writeFileSync(
    entry,
    JSON.stringify({
      type: 'gotcha',
      feature: 'demo',
      trigger: 'running a command from the bundle',
      content:
        'When: running a command from the bundle. Do: run it from the repository root. ' +
        'Check: the output names the repository. Because: the entry point resolves the ' +
        'repository from the working directory.',
    }),
  );
  assert.match(runExpectingFailure('remember', ['--file', entry], cwd), /inactive/);
  run('memory-state', ['active'], cwd);
  assert.match(run('remember', ['--file', entry], cwd), /Appended gotcha/);
  assert.match(read(cwd, '.seed/memory/log.jsonl'), /working directory/);
});

inEachLocation('remember refuses an over-long lesson and writes nothing', (cwd) => {
  const entry = path.join(cwd, 'entry.json');
  writeFileSync(
    entry,
    JSON.stringify({ type: 'gotcha', feature: 'demo', content: 'x'.repeat(401) }),
  );
  run('memory-state', ['active'], cwd);
  assert.match(
    runExpectingFailure('remember', ['--file', entry], cwd),
    /401 characters.*limit of 400/,
  );
  assert.equal(existsSync(path.join(cwd, '.seed/memory/log.jsonl')), false);
});

function rememberLesson(cwd, fields = {}) {
  const entry = path.join(cwd, 'entry.json');
  writeFileSync(
    entry,
    JSON.stringify({
      type: 'gotcha',
      feature: 'demo',
      content:
        'When: claiming. Do: read the spec. Check: a box per rule. Because: it costs a review.',
      ...fields,
    }),
  );
  run('memory-state', ['active'], cwd);
  return run('remember', ['--file', entry], cwd).match(/Appended gotcha (\S+)/)[1];
}

inEachLocation('start prints one memory line and no lesson', (cwd) => {
  const id = rememberLesson(cwd);
  const output = run('start', [TICKET], cwd);
  assert.match(output, /^ {2}memory: {3}1 lesson; `seed.mjs lesson` lists them/m);
  assert.doesNotMatch(output, new RegExp(id.slice(0, 8)));
});

inEachLocation('lesson prints the catalog, and one lesson in full by its short id', (cwd) => {
  assert.match(run('lesson', [], cwd), /^memory: inactive/);
  const id = rememberLesson(cwd);
  const catalog = run('lesson', [], cwd);
  assert.match(catalog, /^Lesson catalog: 1 lesson/);
  assert.match(catalog, new RegExp(`^- \\[gotcha ${id.slice(0, 8)}\\] claiming\\.$`, 'm'));
  const full = run('lesson', [id.slice(0, 8)], cwd);
  assert.match(full, new RegExp(`^\\[gotcha ${id.slice(0, 8)}\\] feature: demo$`, 'm'));
  assert.match(full, /Because: it costs a review\./);
  const recall = JSON.parse(readFileSync(path.join(cwd, '.seed/.local/recall.json'), 'utf8'));
  assert.deepEqual(
    recall.shown.map((shown) => [shown.id, shown.via]),
    [[id, 'lesson']],
  );
});

inEachLocation('a lesson whose paths match no tracked file shows stale', (cwd) => {
  const stale = rememberLesson(cwd, { paths: ['gone/**'] }).slice(0, 8);
  const live = rememberLesson(cwd, { paths: ['README.md'] }).slice(0, 8);
  git(['add', '-A'], cwd);
  git(['commit', '-qm', 'lessons'], cwd);
  for (const output of [run('lesson', [], cwd), run('lessons', [], cwd)]) {
    assert.match(output, new RegExp(`\\[gotcha ${stale} stale\\]`));
    assert.match(output, new RegExp(`\\[gotcha ${live}\\]`));
  }
  assert.match(run('lesson', [stale], cwd), /^paths: gone\/\*\*$/m);
});

inEachLocation('lessons counts the applied lines in commit bodies', (cwd) => {
  assert.match(run('lessons', [], cwd), /memory: inactive/);
  const id = rememberLesson(cwd);
  assert.match(run('lessons', ['demo'], cwd), /1 live lesson\(s\), 1 never applied/);
  git(['add', '-A'], cwd);
  git(['commit', '-qm', `Fix it\n\nLesson ${id.slice(0, 8)} applied: a box per rule.`], cwd);
  const output = run('lessons', ['demo'], cwd);
  assert.match(output, /1 live lesson\(s\), 0 never applied/);
  assert.match(output, new RegExp(`\\[gotcha ${id.slice(0, 8)}\\] applied 1, last \\d{4}-`));
});

inEachLocation(
  'lessons --candidates prints one ranked record per lesson and writes nothing',
  (cwd) => {
    assert.match(run('lessons', ['--candidates'], cwd), /^memory: inactive/);
    const idle = rememberLesson(cwd).slice(0, 8);
    const used = rememberLesson(cwd, { feature: '*' }).slice(0, 8);
    git(['add', '-A'], cwd);
    git(['commit', '-qm', `Fix it\n\nLesson ${used} applied: a box per rule.`], cwd);
    const output = run('lessons', ['--candidates'], cwd);
    const records = output
      .trim()
      .split('\n')
      .map((line) => JSON.parse(line));
    assert.deepEqual(
      records.map(({ id, applied, wrong, repoGlobal }) => [id, applied, wrong, repoGlobal]),
      [
        [used, 1, 0, true],
        [idle, 0, 0, false],
      ],
    );
    assert.equal(git(['status', '--porcelain', '--ignored'], cwd), '');
  },
);

test('lessons reads a history whose commit bodies pass 1 MB', () => {
  const repo = makeRepo();
  try {
    run('memory-state', ['active'], repo);
    const body = path.join(repo, 'body.txt');
    for (let i = 0; i < 3; i += 1) {
      writeFileSync(body, `Commit ${i}\n\n${'x'.repeat(400_000)}\n`);
      git(['commit', '-q', '--allow-empty', '-F', body], repo);
    }
    assert.match(run('lessons', [], repo), /live lesson\(s\)/);
  } finally {
    cleanup(repo);
  }
});

inEachLocation('remember refuses a shapeless lesson, naming the missing label', (cwd) => {
  const entry = path.join(cwd, 'entry.json');
  writeFileSync(
    entry,
    JSON.stringify({
      type: 'gotcha',
      feature: 'demo',
      content: 'When: claiming an Issue. Check: the box is ticked. Because: it costs a review.',
    }),
  );
  run('memory-state', ['active'], cwd);
  assert.match(runExpectingFailure('remember', ['--file', entry], cwd), /"Do:" is missing/);
  assert.equal(existsSync(path.join(cwd, '.seed/memory/log.jsonl')), false);
});

async function waitForServer(url, child) {
  for (let attempt = 0; attempt < 50; attempt += 1) {
    if (child.exitCode !== null) throw new Error(`ui exited with ${child.exitCode}`);
    try {
      return await fetch(url);
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
  }
  throw new Error(`ui never answered ${url}`);
}

for (const [where, enter] of Object.entries(LOCATIONS)) {
  test(`ui serves the invoking repository's issues and the bundle's vendored libraries, from ${where}`, async () => {
    const repo = makeRepo();
    const cwd = enter(repo);
    const port = 4300 + Math.floor(Math.random() * 500);
    const child = spawn('node', [seedEntry, 'ui'], {
      cwd,
      env: { ...process.env, PORT: String(port) },
      stdio: 'ignore',
    });
    const closed = once(child, 'close');
    try {
      const data = await (await waitForServer(`http://localhost:${port}/data.json`, child)).json();
      assert.deepEqual(
        data.map((issue) => issue.relativePath),
        [TICKET],
      );
      const marked = await fetch(`http://localhost:${port}/vendor/marked/marked.esm.js`);
      assert.equal(marked.status, 200);
      assert.ok(existsSync(path.join(cwd, '.seed/.local/data.json')));
      assert.equal(git(['status', '--porcelain', '--', '.seed'], cwd), '');
    } finally {
      child.kill();
      await closed;
      if (cwd !== repo) cleanup(cwd);
      cleanup(repo);
    }
  });
}
