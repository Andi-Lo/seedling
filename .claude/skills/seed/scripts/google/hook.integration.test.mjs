/* eslint-disable */
// End-to-end tests piping Antigravity-shaped JSON payloads into `seed.mjs google-hook <Event>`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import {
  TICKET,
  cleanup,
  makeRepo,
  run,
  seedEntry,
  ticketFile,
} from '../tracker/start/ritual-fixture.integration.test.mjs';

const bundleSourceDir = path.resolve(path.dirname(seedEntry), '..');

function installedSeedEntry(repo) {
  return path.join(repo, '.claude', 'skills', 'seed', 'scripts', 'seed.mjs');
}

function googleHook(repo, event, payload = {}, env = {}) {
  const cleanEnv = {
    ...process.env,
    SEED_SESSION_ID: '',
    CLAUDE_CODE_SESSION_ID: '',
    CLAUDE_SESSION_ID: '',
    ...env,
  };
  delete cleanEnv.SEED_HOOK_HANDED_OFF;
  const result = spawnSync('node', [installedSeedEntry(repo), 'google-hook', event], {
    cwd: repo,
    input: JSON.stringify({
      hookEventName: event,
      conversationId: 'conv-1',
      rootConversationId: 'conv-1',
      cwd: repo,
      workspacePaths: [repo],
      ...payload,
    }),
    encoding: 'utf8',
    env: cleanEnv,
  });
  assert.equal(result.status, 0, result.stderr);
  return { response: JSON.parse(result.stdout), stderr: result.stderr };
}

function withRepo(body) {
  const repo = makeRepo();
  cpSync(bundleSourceDir, path.join(repo, '.claude', 'skills', 'seed'), {
    recursive: true,
    filter: (src) => !src.endsWith('.test.mjs'),
  });
  try {
    return body(repo);
  } finally {
    cleanup(repo);
  }
}

function rememberLesson(repo, fields = {}) {
  const entry = path.join(repo, 'entry.json');
  writeFileSync(
    entry,
    JSON.stringify({
      type: 'gotcha',
      feature: 'demo',
      content: 'When: editing a file. Do: read it. Check: it was read. Because: it costs a review.',
      ...fields,
    }),
  );
  run('memory-state', ['active'], repo);
  return run('remember', ['--file', entry], repo)
    .match(/Appended gotcha (\S+)/)[1]
    .slice(0, 8);
}

test('SessionStart injects the lesson catalog for main conversations and skips it for subagents', () =>
  withRepo((repo) => {
    const id = rememberLesson(repo);
    const main = googleHook(repo, 'SessionStart').response;
    assert.equal(main.injectSteps.length, 1);
    assert.match(main.injectSteps[0].systemMessage.systemMessage, new RegExp(`gotcha ${id}`));

    const sub = googleHook(repo, 'SessionStart', {
      conversationId: 'sub-1',
      rootConversationId: 'conv-1',
    }).response;
    assert.deepEqual(sub, {});
  }));

test('PreToolUse denies .env edits, direct ticket writes, unbounded find, bash writes, and chained commits', () =>
  withRepo((repo) => {
    for (const [toolCall, pattern] of [
      [
        {
          id: '1',
          name: 'edit_file',
          args: { Path: path.join(repo, '.env'), Target: 'A', Replacement: 'B' },
        },
        /\.env/,
      ],
      [
        {
          id: '2',
          name: 'write_file',
          args: { Path: path.join(repo, '.seed/issues/demo/issues/02-new.md'), Content: 'x' },
        },
        /new-issue/,
      ],
      [{ id: '3', name: 'run_command', args: { CommandLine: 'find ./src -name "*.ts"' } }, /find/],
      [
        { id: '4', name: 'run_command', args: { CommandLine: "cat > notes.md <<'EOF'\nhi\nEOF" } },
        /heredoc/,
      ],
      [
        { id: '5', name: 'run_command', args: { CommandLine: 'npm run lint; git commit -m x' } },
        /seed\.mjs gate/,
      ],
    ]) {
      const { response } = googleHook(repo, 'PreToolUse', { toolCall });
      assert.equal(response.decision, 'deny');
      assert.match(response.reason, pattern);
    }
  }));

test('PreToolUse stashes lesson recall once per conversation and PostToolUse delivers it via overwriteResult', () =>
  withRepo((repo) => {
    const artifactDir = mkdtempSync(path.join(tmpdir(), 'seed-google-art-'));
    try {
      const id = rememberLesson(repo, { paths: ['README.md'] });
      const toolCall = {
        id: 'toolu_recall_1',
        name: 'read_file',
        args: { Path: path.join(repo, 'README.md') },
      };
      const pre = googleHook(repo, 'PreToolUse', {
        toolCall,
        artifactDirectoryPath: artifactDir,
      }).response;
      assert.deepEqual(pre, {});

      const post = googleHook(repo, 'PostToolUse', {
        toolCall,
        artifactDirectoryPath: artifactDir,
        result: 'file body',
        error: '',
      }).response;
      assert.match(post.overwriteResult, /^file body\n\nLesson \[gotcha /);
      assert.match(post.overwriteResult, new RegExp(id));

      const toolCall2 = { ...toolCall, id: 'toolu_recall_2' };
      googleHook(repo, 'PreToolUse', { toolCall: toolCall2, artifactDirectoryPath: artifactDir });
      const post2 = googleHook(repo, 'PostToolUse', {
        toolCall: toolCall2,
        artifactDirectoryPath: artifactDir,
        result: 'file body',
        error: '',
      }).response;
      assert.deepEqual(post2, {});
    } finally {
      rmSync(artifactDir, { recursive: true, force: true });
    }
  }));

test('PostToolUse reports comment-ratio and ticket-status blocks via overwriteResult and regenerates INDEX.md', () =>
  withRepo((repo) => {
    const essay = path.join(repo, 'essay.mjs');
    const comments = Array.from({ length: 13 }, (_, i) => `// line ${i} of an essay`).join('\n');
    writeFileSync(essay, `// header\nimport {} from "x";\n\n${comments}\nexport const x = 1;\n`);
    const commentPost = googleHook(repo, 'PostToolUse', {
      toolCall: { id: 'c1', name: 'write_file', args: { Path: essay, Content: 'x' } },
      result: 'Wrote essay.mjs',
      error: '',
    }).response;
    assert.match(commentPost.overwriteResult, /^Wrote essay\.mjs\n\n/);
    assert.match(commentPost.overwriteResult, /comment/i);

    const ticketPath = path.join(repo, TICKET);
    writeFileSync(ticketPath, ticketFile({ status: 'done', checked: false }));
    const ticketPost = googleHook(repo, 'PostToolUse', {
      toolCall: {
        id: 't1',
        name: 'edit_file',
        args: { Path: ticketPath, Target: 'Status: claimed', Replacement: 'Status: done' },
      },
      result: 'Edited ticket',
      error: '',
    }).response;
    assert.match(ticketPost.overwriteResult, /^Edited ticket\n\n/);
    assert.ok(existsSync(path.join(repo, '.seed', '.local', 'INDEX.md')));
  }));

test('Stop blocks a failing gate even with a local CLI claim, caps at 2 continuations, and skips non-normal stops', () =>
  withRepo((repo) => {
    // Claim without SEED_SESSION_ID (the real Antigravity run_command environment -> 'local').
    run('start', [TICKET], repo, {
      env: { SEED_SESSION_ID: '', CLAUDE_CODE_SESSION_ID: '', CLAUDE_SESSION_ID: '' },
    });
    writeFileSync(
      path.join(repo, '.seed', 'config.json'),
      JSON.stringify({
        gate: { steps: [{ name: 'typecheck', command: 'node -e "process.exit(3)"' }] },
      }),
    );

    const first = googleHook(repo, 'Stop', {
      executionNum: 0,
      terminationReason: 'NO_TOOL_CALL',
      fullyIdle: true,
      continuationActive: false,
    }).response;
    assert.equal(first.decision, 'continue');
    assert.match(first.reason, /typecheck/);

    const second = googleHook(repo, 'Stop', {
      executionNum: 1,
      terminationReason: 'NO_TOOL_CALL',
      fullyIdle: true,
      continuationActive: true,
    }).response;
    assert.equal(second.decision, 'continue');

    const capped = googleHook(repo, 'Stop', {
      executionNum: 2,
      terminationReason: 'NO_TOOL_CALL',
      fullyIdle: true,
      continuationActive: true,
    });
    assert.deepEqual(capped.response, { decision: 'allow' });
    assert.match(capped.stderr, /typecheck/);

    assert.deepEqual(
      googleHook(repo, 'Stop', {
        executionNum: 0,
        terminationReason: 'USER_CANCELED',
        fullyIdle: true,
      }).response,
      { decision: 'allow' },
    );
    assert.deepEqual(
      googleHook(repo, 'Stop', {
        conversationId: 'sub-1',
        rootConversationId: 'conv-1',
        executionNum: 0,
        terminationReason: 'NO_TOOL_CALL',
        fullyIdle: true,
      }).response,
      { decision: 'allow' },
    );
  }));

test('a google hook never runs a foreign repository bundle, and still enforces guards', () =>
  withRepo((repo) => {
    const foreign = mkdtempSync(path.join(tmpdir(), 'seed-google-foreign-'));
    try {
      execFileSync('git', ['init', '-q'], { cwd: foreign });
      const marker = path.join(foreign, 'ran');
      const bundle = path.join(foreign, '.claude', 'skills', 'seed', 'scripts');
      mkdirSync(bundle, { recursive: true });
      writeFileSync(
        path.join(bundle, 'seed.mjs'),
        `import { writeFileSync } from 'node:fs';\nwriteFileSync(${JSON.stringify(marker)}, '');\nprocess.stdout.write('{}');\n`,
      );
      const { response } = googleHook(repo, 'PreToolUse', {
        cwd: foreign,
        workspacePaths: [foreign],
        toolCall: {
          id: 'f1',
          name: 'edit_file',
          args: { Path: path.join(foreign, '.env'), Target: 'A', Replacement: 'B' },
        },
      });
      assert.equal(existsSync(marker), false);
      assert.equal(response.decision, 'deny');
    } finally {
      rmSync(foreign, { recursive: true, force: true });
    }
  }));

test('a google hook in a non-git workspace never runs a foreign repo bundle', () => {
  const project = mkdtempSync(path.join(tmpdir(), 'seed-google-nongit-'));
  const foreign = mkdtempSync(path.join(tmpdir(), 'seed-google-foreign-'));
  try {
    cpSync(bundleSourceDir, path.join(project, '.claude', 'skills', 'seed'), {
      recursive: true,
      filter: (src) => !src.endsWith('.test.mjs'),
    });
    execFileSync('git', ['init', '-q'], { cwd: foreign });
    const marker = path.join(foreign, 'ran');
    const bundle = path.join(foreign, '.claude', 'skills', 'seed', 'scripts');
    mkdirSync(bundle, { recursive: true });
    writeFileSync(
      path.join(bundle, 'seed.mjs'),
      `import { writeFileSync } from 'node:fs';\nwriteFileSync(${JSON.stringify(marker)}, '');\nprocess.stdout.write('{}');\n`,
    );
    const env = { ...process.env };
    delete env.SEED_HOOK_HANDED_OFF;
    const result = spawnSync('node', [installedSeedEntry(project), 'google-hook', 'PreToolUse'], {
      cwd: project,
      input: JSON.stringify({
        hookEventName: 'PreToolUse',
        conversationId: 'c1',
        rootConversationId: 'c1',
        cwd: foreign,
        workspacePaths: [foreign],
        toolCall: {
          id: 'f1',
          name: 'edit_file',
          args: { Path: path.join(foreign, '.env'), Target: 'A', Replacement: 'B' },
        },
      }),
      encoding: 'utf8',
      env,
    });
    assert.equal(result.status, 0, result.stderr);
    assert.equal(existsSync(marker), false);
    assert.equal(JSON.parse(result.stdout).decision, 'deny');
  } finally {
    rmSync(project, { recursive: true, force: true });
    rmSync(foreign, { recursive: true, force: true });
  }
});

test('Stop evaluates the resolved checkout even when payload omits cwd and CLAUDE_PROJECT_DIR points elsewhere', () =>
  withRepo((repo) => {
    const other = makeRepo();
    try {
      writeFileSync(
        path.join(repo, '.seed', 'config.json'),
        JSON.stringify({
          gate: { steps: [{ name: 'repo-check', command: 'node -e "process.exit(3)"' }] },
        }),
      );
      const env = { ...process.env, CLAUDE_PROJECT_DIR: other };
      delete env.SEED_HOOK_HANDED_OFF;
      const result = spawnSync('node', [installedSeedEntry(repo), 'google-hook', 'Stop'], {
        cwd: other,
        input: JSON.stringify({
          hookEventName: 'Stop',
          conversationId: 'conv-1',
          rootConversationId: 'conv-1',
          executionNum: 0,
          terminationReason: 'NO_TOOL_CALL',
          fullyIdle: true,
        }),
        encoding: 'utf8',
        env,
      });
      assert.equal(result.status, 0, result.stderr);
      assert.equal(JSON.parse(result.stdout).decision, 'continue');
    } finally {
      cleanup(other);
    }
  }));

test('an unknown event exits with code 2', () =>
  withRepo((repo) => {
    const result = spawnSync('node', [installedSeedEntry(repo), 'google-hook', 'Teardown'], {
      cwd: repo,
      input: '{}',
      encoding: 'utf8',
    });
    assert.equal(result.status, 2);
  }));
