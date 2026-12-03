/* eslint-disable */
// `seed.mjs hook <Event>` fed recorded Claude payloads: one decision per event, and the same
// decision and side effects when the same event arrives twice (seed-bundle spec, seam 2).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import {
  SESSION,
  TICKET,
  cleanup,
  makeRepo,
  run,
  seedEntry,
  ticketFile,
} from '../tracker/start/ritual-fixture.integration.test.mjs';
import { combineOutputs } from './dispatch.mjs';

const projectNodeModules = path.dirname(
  path.dirname(createRequire(import.meta.url).resolve('prettier/package.json')),
);

function hook(repo, event, payload = {}, env = {}) {
  const output = execFileSync('node', [seedEntry, 'hook', event], {
    cwd: repo,
    input: JSON.stringify({
      session_id: SESSION,
      cwd: repo,
      hook_event_name: event,
      ...payload,
    }),
    encoding: 'utf8',
    env: {
      ...process.env,
      SEED_SESSION_ID: '',
      CLAUDE_CODE_SESSION_ID: SESSION,
      CLAUDE_PROJECT_DIR: repo,
      ...env,
    },
    stdio: ['pipe', 'pipe', 'pipe'],
  });
  return JSON.parse(output);
}

function hookTwice(repo, event, payload) {
  const first = hook(repo, event, payload);
  assert.deepEqual(hook(repo, event, payload), first, 'a repeated event gives the same decision');
  return first;
}

function withRepo(body) {
  const repo = makeRepo();
  try {
    return body(repo);
  } finally {
    cleanup(repo);
  }
}

test('SessionStart and SubagentStart pass in a project that declares no formatter', () =>
  withRepo((repo) => {
    assert.deepEqual(hookTwice(repo, 'SessionStart', { source: 'startup' }), {});
    assert.deepEqual(hookTwice(repo, 'SubagentStart', { agent_type: 'Explore' }), {});
  }));

function rememberLesson(repo, state = 'active', fields = {}) {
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
  const id = run('remember', ['--file', entry], repo).match(/Appended gotcha (\S+)/)[1];
  if (state !== 'active') run('memory-state', [state], repo);
  return id.slice(0, 8);
}

test('SessionStart hands the agent the Lesson catalog on every source; SubagentStart does not', () =>
  withRepo((repo) => {
    const id = rememberLesson(repo);
    for (const source of ['startup', 'resume', 'clear', 'compact']) {
      const context = hookTwice(repo, 'SessionStart', { source }).hookSpecificOutput
        ?.additionalContext;
      assert.match(context, /^Lesson catalog: 1 lesson/);
      assert.match(context, /a lesson with `paths` arrives in full when you touch a matching file/);
      assert.match(context, new RegExp(`^- \\[gotcha ${id}\\] editing a file\\.$`, 'm'));
    }
    assert.deepEqual(hookTwice(repo, 'SubagentStart', { agent_type: 'Explore' }), {});
  }));

test('SessionStart adds no catalog while memory is inactive', () =>
  withRepo((repo) => {
    rememberLesson(repo, 'inactive');
    assert.deepEqual(hookTwice(repo, 'SessionStart', { source: 'startup' }), {});
  }));

function readReadme(repo, toolUseId, extra = {}) {
  const output = hook(repo, 'PreToolUse', {
    tool_name: 'Read',
    tool_input: { file_path: path.join(repo, 'README.md') },
    tool_use_id: toolUseId,
    ...extra,
  });
  return output.hookSpecificOutput?.additionalContext ?? null;
}

test('PreToolUse hands over a lesson whose paths match the file, once per agent', () =>
  withRepo((repo) => {
    const id = rememberLesson(repo, 'active', { paths: ['README.md'] });
    const first = readReadme(repo, 'toolu_1');
    assert.match(
      first,
      new RegExp(`^Lesson \\[gotcha ${id}\\] from the memory log, about \`README.md\`:`),
    );
    assert.match(first, new RegExp(`\`Lesson ${id} wrong: <why>\``));
    assert.match(first, /If it does not fit this work, write nothing\./);
    assert.equal(readReadme(repo, 'toolu_1'), first, 'the same tool event gives the same answer');
    assert.equal(readReadme(repo, 'toolu_2'), null);
    assert.equal(readReadme(repo, 'toolu_3', { agent_id: 'agent-a' }), first);

    hook(repo, 'SessionStart', { source: 'compact' });
    assert.equal(readReadme(repo, 'toolu_4'), first);

    const recall = JSON.parse(readFileSync(path.join(repo, '.seed/.local/recall.json'), 'utf8'));
    assert.deepEqual(
      recall.shown.map((shown) => [shown.agent, shown.via, shown.file]),
      [
        [null, 'path', 'README.md'],
        ['agent-a', 'path', 'README.md'],
        [null, 'path', 'README.md'],
      ],
    );
  }));

test('a lesson on a call another hook denies still arrives on the next match', () =>
  withRepo((repo) => {
    const id = rememberLesson(repo, 'active', { paths: ['.env'] });
    writeFileSync(path.join(repo, '.env'), 'A=1\n');
    const denied = hook(repo, 'PreToolUse', {
      tool_name: 'Edit',
      tool_input: { file_path: path.join(repo, '.env'), old_string: 'A', new_string: 'B' },
      tool_use_id: 'toolu_1',
    });
    assert.equal(denied.hookSpecificOutput.permissionDecision, 'deny');
    const read = hook(repo, 'PreToolUse', {
      tool_name: 'Read',
      tool_input: { file_path: path.join(repo, '.env') },
      tool_use_id: 'toolu_2',
    });
    assert.match(read.hookSpecificOutput?.additionalContext ?? '', new RegExp(`gotcha ${id}`));
  }));

test('PreToolUse hands over nothing for the memory log, a Bash call, or inactive memory', () =>
  withRepo((repo) => {
    rememberLesson(repo, 'active', { paths: ['**'] });
    const memoryRead = hook(repo, 'PreToolUse', {
      tool_name: 'Read',
      tool_input: { file_path: path.join(repo, '.seed/memory/log.jsonl') },
      tool_use_id: 'toolu_1',
    });
    assert.deepEqual(memoryRead, {});
    const outside = hook(repo, 'PreToolUse', {
      tool_name: 'Read',
      tool_input: { file_path: path.join(path.dirname(repo), 'elsewhere.md') },
      tool_use_id: 'toolu_outside',
    });
    assert.deepEqual(outside, {});
    assert.deepEqual(
      hook(repo, 'PreToolUse', { tool_name: 'Bash', tool_input: { command: 'cat README.md' } }),
      {},
    );
    run('memory-state', ['inactive'], repo);
    assert.equal(readReadme(repo, 'toolu_2'), null);
    assert.equal(existsSync(path.join(repo, '.seed/.local/recall.json')), false);
  }));

test('PreToolUse denies a .env edit', () =>
  withRepo((repo) => {
    const decision = hookTwice(repo, 'PreToolUse', {
      tool_name: 'Edit',
      tool_input: { file_path: path.join(repo, '.env'), old_string: 'A', new_string: 'B' },
    });
    assert.equal(decision.hookSpecificOutput.hookEventName, 'PreToolUse');
    assert.equal(decision.hookSpecificOutput.permissionDecision, 'deny');
  }));

test('PreToolUse denies writing a new ticket file directly', () =>
  withRepo((repo) => {
    const decision = hookTwice(repo, 'PreToolUse', {
      tool_name: 'Write',
      tool_input: {
        file_path: path.join(repo, '.seed/issues/demo/issues/02-new.md'),
        content: 'x',
      },
    });
    assert.match(decision.hookSpecificOutput.permissionDecisionReason, /seed\.mjs new-issue/);
  }));

test('PreToolUse denies an unbounded find, and the deny wins over the noise trim', () =>
  withRepo((repo) => {
    const decision = hookTwice(repo, 'PreToolUse', {
      tool_name: 'Bash',
      tool_input: { command: 'find ./src -name "*.ts"' },
    });
    assert.equal(decision.hookSpecificOutput.permissionDecision, 'deny');
    assert.equal(decision.hookSpecificOutput.updatedInput, undefined);
  }));

test('PreToolUse denies a heredoc into a file, and the deny wins over the noise trim', () =>
  withRepo((repo) => {
    const decision = hookTwice(repo, 'PreToolUse', {
      tool_name: 'Bash',
      tool_input: { command: "npm test && cat > notes.md <<'EOF'\nRun `npm test`.\nEOF" },
    });
    assert.equal(decision.hookSpecificOutput.permissionDecision, 'deny');
    assert.match(decision.hookSpecificOutput.permissionDecisionReason, /heredoc/);
    assert.equal(decision.hookSpecificOutput.updatedInput, undefined);
  }));

test('PreToolUse lets a heredoc into a file through when .seed/config.json turns the guard off', () =>
  withRepo((repo) => {
    const payload = {
      tool_name: 'Bash',
      tool_input: { command: "cat > notes.md <<'EOF'\nhello\nEOF" },
    };
    assert.equal(
      hookTwice(repo, 'PreToolUse', payload).hookSpecificOutput.permissionDecision,
      'deny',
    );
    writeFileSync(
      path.join(repo, '.seed', 'config.json'),
      JSON.stringify({ guards: { bashFileWrite: false } }),
    );
    assert.deepEqual(hookTwice(repo, 'PreToolUse', payload), {});
  }));

test('PreToolUse denies a commit chained after a check, and names the gate command', () =>
  withRepo((repo) => {
    const decision = hookTwice(repo, 'PreToolUse', {
      tool_name: 'Bash',
      tool_input: { command: 'npm run lint; git commit -m x' },
    });
    assert.equal(decision.hookSpecificOutput.permissionDecision, 'deny');
    assert.match(decision.hookSpecificOutput.permissionDecisionReason, /seed\.mjs gate/);
    assert.match(decision.hookSpecificOutput.permissionDecisionReason, /`npm run lint`/);
  }));

test('PreToolUse passes a commit after staging, and a commit alone', () =>
  withRepo((repo) => {
    for (const command of ['git add -A && git commit -m x', 'git commit -m x']) {
      assert.deepEqual(
        hookTwice(repo, 'PreToolUse', { tool_name: 'Bash', tool_input: { command } }),
        {},
      );
    }
  }));

test('PreToolUse lets a chained commit through when guards.commitChain is false', () =>
  withRepo((repo) => {
    const payload = { tool_name: 'Bash', tool_input: { command: 'npm run lint; git commit -m x' } };
    writeFileSync(
      path.join(repo, '.seed', 'config.json'),
      JSON.stringify({ guards: { bashFileWrite: false } }),
    );
    assert.equal(
      hookTwice(repo, 'PreToolUse', payload).hookSpecificOutput.permissionDecision,
      'deny',
    );
    writeFileSync(
      path.join(repo, '.seed', 'config.json'),
      JSON.stringify({ guards: { commitChain: false } }),
    );
    assert.deepEqual(hookTwice(repo, 'PreToolUse', payload), {});
  }));

test('PreToolUse trims a noisy test command, keeping the rest of the tool input', () =>
  withRepo((repo) => {
    const decision = hookTwice(repo, 'PreToolUse', {
      tool_name: 'Bash',
      tool_input: { command: 'npm test', description: 'Run tests' },
    });
    assert.equal(decision.hookSpecificOutput.permissionDecision, 'allow');
    assert.notEqual(decision.hookSpecificOutput.updatedInput.command, 'npm test');
    assert.equal(decision.hookSpecificOutput.updatedInput.description, 'Run tests');
  }));

test("PreToolUse quotes the bundle's own tracker doc back for a new-issue invocation", () =>
  withRepo((repo) => {
    for (const command of [
      'node .claude/skills/seed/scripts/seed.mjs new-issue demo "Another thing"',
      'npm run seed:new-issue -- demo "Another thing"',
    ]) {
      const decision = hookTwice(repo, 'PreToolUse', {
        tool_name: 'Bash',
        tool_input: { command },
      });
      assert.match(decision.hookSpecificOutput.additionalContext, /^- `seed\.mjs new-issue/);
    }
  }));

test('PreToolUse passes a tool no seedling hook matches', () =>
  withRepo((repo) => {
    assert.deepEqual(hookTwice(repo, 'PreToolUse', { tool_name: 'Read', tool_input: {} }), {});
  }));

test('PostToolUse blocks a comment run far longer than the code under it', () =>
  withRepo((repo) => {
    const file = path.join(repo, 'essay.mjs');
    const essay = Array.from({ length: 13 }, (_, i) => `// line ${i} of a long essay`).join('\n');
    writeFileSync(file, `// header\nimport {} from "x";\n\n${essay}\nexport const x = 1;\n`);
    const decision = hookTwice(repo, 'PostToolUse', {
      tool_name: 'Write',
      tool_input: { file_path: file, content: 'x' },
    });
    assert.equal(decision.decision, 'block');
  }));

test('PostToolUse honours a comment-ratio exemption from .seed/config.json', () =>
  withRepo((repo) => {
    writeFileSync(
      path.join(repo, '.seed', 'config.json'),
      JSON.stringify({ commentRatio: { exemptFiles: ['essay.mjs'] } }),
    );
    const file = path.join(repo, 'essay.mjs');
    const essay = Array.from({ length: 13 }, (_, i) => `// line ${i} of a long essay`).join('\n');
    writeFileSync(file, `// header\nimport {} from "x";\n\n${essay}\nexport const x = 1;\n`);
    const decision = hookTwice(repo, 'PostToolUse', {
      tool_name: 'Write',
      tool_input: { file_path: file, content: 'x' },
    });
    assert.deepEqual(decision, {});
  }));

test('PostToolUse blocks a TypeScript comment essay, and SEED_SKIP_COMMENT_GATE=1 bypasses it', () =>
  withRepo((repo) => {
    const file = path.join(repo, 'essay.ts');
    const essay = Array.from({ length: 13 }, (_, i) => `// line ${i} of a long essay`).join('\n');
    writeFileSync(
      file,
      `// header\nimport {} from "x";\n\n${essay}\nexport const x: number = 1;\n`,
    );
    const payload = { tool_name: 'Write', tool_input: { file_path: file, content: 'x' } };
    assert.equal(hookTwice(repo, 'PostToolUse', payload).decision, 'block');
    assert.deepEqual(hook(repo, 'PostToolUse', payload, { SEED_SKIP_COMMENT_GATE: '1' }), {});
  }));

test('PostToolUse blocks the edit that sets Status: done while a criterion is unchecked', () =>
  withRepo((repo) => {
    const ticketPath = path.join(repo, TICKET);
    writeFileSync(ticketPath, ticketFile({ status: 'done', checked: false }));
    const decision = hookTwice(repo, 'PostToolUse', {
      tool_name: 'Edit',
      tool_input: { file_path: ticketPath, old_string: 'x', new_string: 'Status: done' },
    });
    assert.equal(decision.decision, 'block');
  }));

test('PostToolUse regenerates INDEX.md after a ticket edit and after a merge', () =>
  withRepo((repo) => {
    const index = path.join(repo, '.seed', '.local', 'INDEX.md');
    hookTwice(repo, 'PostToolUse', {
      tool_name: 'Edit',
      tool_input: { file_path: path.join(repo, TICKET), old_string: 'a', new_string: 'b' },
    });
    const afterEdit = readFileSync(index, 'utf8');
    assert.match(afterEdit, /demo/);

    writeFileSync(path.join(repo, TICKET), ticketFile({ status: 'wontfix' }));
    hookTwice(repo, 'PostToolUse', { tool_name: 'Bash', tool_input: { command: 'git merge x' } });
    assert.notEqual(readFileSync(index, 'utf8'), afterEdit);
  }));

test("the format hook uses the project's own Prettier, and does nothing without one", () =>
  withRepo((repo) => {
    const file = path.join(repo, 'ugly.mjs');
    const ugly = 'export const  x={a:1}\n';
    const payload = { tool_name: 'Write', tool_input: { file_path: file, content: ugly } };

    writeFileSync(file, ugly);
    hookTwice(repo, 'PostToolUse', payload);
    assert.equal(readFileSync(file, 'utf8'), ugly);

    writeFileSync(
      path.join(repo, 'package.json'),
      JSON.stringify({ devDependencies: { prettier: '*' } }),
    );
    symlinkSync(
      projectNodeModules,
      path.join(repo, 'node_modules'),
      process.platform === 'win32' ? 'junction' : 'dir',
    );
    hookTwice(repo, 'PostToolUse', payload);
    assert.equal(readFileSync(file, 'utf8'), 'export const x = { a: 1 };\n');
  }));

test('Stop passes with only the built-in checks, and reminds while the bound ticket is open', () =>
  withRepo((repo) => {
    assert.deepEqual(hookTwice(repo, 'Stop', {}), {});
    run('start', [TICKET], repo);
    assert.match(hookTwice(repo, 'Stop', {}).systemMessage, /still open/);
  }));

test('a hook reads the session SEED_SESSION_ID names, ahead of the payload and the Claude session', () =>
  withRepo((repo) => {
    run('start', [TICKET], repo, { env: { SEED_SESSION_ID: 'pi-one' } });
    const asPi = { SEED_SESSION_ID: 'pi-one' };
    assert.match(hook(repo, 'Stop', { session_id: 'other' }, asPi).systemMessage, /still open/);
    assert.deepEqual(hook(repo, 'Stop', { session_id: 'other' }), {});
  }));

test('Stop blocks on a failing consumer step from .seed/config.json, after the built-in checks', () =>
  withRepo((repo) => {
    writeFileSync(
      path.join(repo, '.seed', 'config.json'),
      JSON.stringify({
        gate: { steps: [{ name: 'typecheck', command: 'node -e "process.exit(3)"' }] },
      }),
    );
    const decision = hookTwice(repo, 'Stop', {});
    assert.equal(decision.decision, 'block');
    assert.match(decision.reason, /typecheck/);

    writeFileSync(path.join(repo, TICKET), 'not a ticket\n');
    assert.match(hook(repo, 'Stop', {}).reason, /issue frontmatter/);
  }));

test('Stop skips a failing step that runs only at close, and blocks on one that runs at stop', () =>
  withRepo((repo) => {
    const failing = 'node -e "process.exit(3)"';
    const configure = (on) =>
      writeFileSync(
        path.join(repo, '.seed', 'config.json'),
        JSON.stringify({ gate: { steps: [{ name: 'slow tests', command: failing, on }] } }),
      );

    configure(['close']);
    assert.deepEqual(hook(repo, 'Stop', {}), {});

    configure(['stop']);
    const decision = hook(repo, 'Stop', {});
    assert.equal(decision.decision, 'block');
    assert.match(decision.reason, /slow tests/);
  }));

test('an unknown event exits non-zero', () =>
  withRepo((repo) => {
    assert.throws(() => hook(repo, 'Teardown'));
  }));

test('combineOutputs merges text fields and lets a block or deny win', () => {
  assert.deepEqual(combineOutputs('Stop', [null, undefined]), {});
  assert.deepEqual(
    combineOutputs('Stop', [
      { systemMessage: 'one' },
      { decision: 'block', reason: 'gate failed' },
      { systemMessage: 'two' },
    ]),
    { decision: 'block', reason: 'gate failed', systemMessage: 'one\n\ntwo' },
  );
  assert.deepEqual(
    combineOutputs('PreToolUse', [
      { hookSpecificOutput: { permissionDecision: 'allow', additionalContext: 'ctx' } },
      { hookSpecificOutput: { permissionDecision: 'deny', permissionDecisionReason: 'no' } },
    ]),
    {
      hookSpecificOutput: {
        hookEventName: 'PreToolUse',
        permissionDecision: 'deny',
        permissionDecisionReason: 'no',
      },
    },
  );
});
