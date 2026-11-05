import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync, execFileSync } from 'node:child_process';
import { appendFileSync, mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const script = path.join(path.dirname(fileURLToPath(import.meta.url)), 'validate-memory.mjs');

function git(cwd, ...args) {
  execFileSync('git', args, { cwd, stdio: 'ignore' });
}

test('validate-memory leaves a pre-cap long lesson alone once the log is local (untracked)', () => {
  const cwd = mkdtempSync(path.join(tmpdir(), 'seed-cap-'));
  try {
    git(cwd, 'init', '-q');
    git(cwd, 'config', 'user.email', 't@t');
    git(cwd, 'config', 'user.name', 't');
    mkdirSync(path.join(cwd, '.seed/memory'), { recursive: true });
    const preCapLesson = {
      id: 'a',
      ts: '2026-01-01T00:00:00.000Z',
      type: 'gotcha',
      feature: 'demo',
      content: 'x'.repeat(1400),
    };
    writeFileSync(path.join(cwd, '.seed/memory/log.jsonl'), JSON.stringify(preCapLesson) + '\n');
    git(cwd, 'add', '.');
    git(cwd, 'commit', '-qm', 'pre-cap lesson');
    // What `memory-state local` does to the log: untrack it, keep the bytes.
    git(cwd, 'rm', '--cached', '-q', '.seed/memory/log.jsonl');
    git(cwd, 'commit', '-qm', 'memory local');

    const result = spawnSync(process.execPath, [script], { cwd, encoding: 'utf8' });
    assert.equal(result.status, 0, result.stderr);
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
});

test('validate-memory fails a long lesson appended after the committed baseline', () => {
  const cwd = mkdtempSync(path.join(tmpdir(), 'seed-cap-'));
  try {
    git(cwd, 'init', '-q');
    git(cwd, 'config', 'user.email', 't@t');
    git(cwd, 'config', 'user.name', 't');
    mkdirSync(path.join(cwd, '.seed/memory'), { recursive: true });
    const logPath = path.join(cwd, '.seed/memory/log.jsonl');
    const lesson = (id, content) =>
      JSON.stringify({
        id,
        ts: '2026-01-01T00:00:00.000Z',
        type: 'gotcha',
        feature: 'demo',
        content,
      });
    writeFileSync(logPath, lesson('a', 'A short committed lesson.') + '\n');
    git(cwd, 'add', '.');
    git(cwd, 'commit', '-qm', 'baseline');
    appendFileSync(logPath, lesson('b', 'x'.repeat(401)) + '\n');

    const result = spawnSync(process.execPath, [script], { cwd, encoding: 'utf8' });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /401 characters, over the limit of 400/);
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
});

test('validate-memory passes a committed legacy lesson and fails a shapeless one appended after it', () => {
  const cwd = mkdtempSync(path.join(tmpdir(), 'seed-shape-'));
  try {
    git(cwd, 'init', '-q');
    git(cwd, 'config', 'user.email', 't@t');
    git(cwd, 'config', 'user.name', 't');
    mkdirSync(path.join(cwd, '.seed/memory'), { recursive: true });
    const logPath = path.join(cwd, '.seed/memory/log.jsonl');
    const lesson = (id, content) =>
      JSON.stringify({
        id,
        ts: '2026-01-01T00:00:00.000Z',
        type: 'gotcha',
        feature: 'demo',
        content,
      });
    writeFileSync(logPath, lesson('a', 'Trigger: a. Lesson: b. Correction: c.') + '\n');
    git(cwd, 'add', '.');
    git(cwd, 'commit', '-qm', 'legacy lesson');

    const clean = spawnSync(process.execPath, [script], { cwd, encoding: 'utf8' });
    assert.equal(clean.status, 0, clean.stderr);

    appendFileSync(logPath, lesson('b', 'Trigger: x. Lesson: y. Correction: z.') + '\n');
    const result = spawnSync(process.execPath, [script], { cwd, encoding: 'utf8' });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /"When:" is missing/);
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
});

test('validate-memory passes an untracked local log of legacy lessons', () => {
  const cwd = mkdtempSync(path.join(tmpdir(), 'seed-shape-'));
  try {
    git(cwd, 'init', '-q');
    mkdirSync(path.join(cwd, '.seed/memory'), { recursive: true });
    const legacy = { id: 'a', ts: '2026-01-01T00:00:00.000Z', type: 'gotcha', feature: 'demo' };
    writeFileSync(
      path.join(cwd, '.seed/memory/log.jsonl'),
      JSON.stringify({ ...legacy, content: 'Trigger: a. Lesson: b.' }) + '\n',
    );
    const result = spawnSync(process.execPath, [script], { cwd, encoding: 'utf8' });
    assert.equal(result.status, 0, result.stderr);
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
});
