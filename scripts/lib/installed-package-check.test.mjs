import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { runInstalledPackageCheck } from './installed-package-check.mjs';

const checkModule = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  'installed-package-check.mjs',
);

// A package root whose consumer-suite runner is the given script, copied by the check as it
// copies the real one.
async function withPackage(runnerSource, run) {
  const root = realpathSync.native(mkdtempSync(path.join(tmpdir(), 'ipc-')));
  try {
    mkdirSync(path.join(root, 'scripts'), { recursive: true });
    mkdirSync(path.join(root, '.claude', 'skills', 'seed'), { recursive: true });
    writeFileSync(path.join(root, 'scripts', 'run-consumer-tests.mjs'), runnerSource);
    writeFileSync(path.join(root, '.claude', 'skills', 'seed', 'x.txt'), 'x');
    return await run(root);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

const copies = (root) => readdirSync(path.join(root, 'node_modules'));

test('the check resolves to the consumer suite exit status and removes its copy', async () => {
  for (const status of [0, 3]) {
    await withPackage(`process.exit(${status});\n`, async (root) => {
      assert.equal(await runInstalledPackageCheck(root, { stdio: 'ignore' }), status);
      assert.deepEqual(copies(root), []);
    });
  }
});

test('a consumer suite killed by a signal counts as a failure', async () => {
  await withPackage("process.kill(process.pid, 'SIGKILL');\n", async (root) => {
    assert.equal(await runInstalledPackageCheck(root, { stdio: 'ignore' }), 1);
    assert.deepEqual(copies(root), []);
  });
});

test('an interrupted installed-package check stops its child and leaves no copy', async () => {
  const runner =
    "import { writeFileSync } from 'node:fs';\n" +
    "writeFileSync('child.pid', String(process.pid));\n" +
    'setTimeout(() => {}, 5000);\n';
  await withPackage(runner, async (root) => {
    const driver = `import { runInstalledPackageCheck } from ${JSON.stringify(pathToFileURL(checkModule).href)};
process.on('message', () => process.emit('SIGTERM', 'SIGTERM'));
process.exitCode = await runInstalledPackageCheck(${JSON.stringify(root)}, { stdio: 'ignore' });`;
    const env = { ...process.env };
    delete env.NODE_TEST_CONTEXT;
    const parent = spawn(process.execPath, ['--input-type=module', '-e', driver], {
      env,
      stdio: ['ignore', 'ignore', 'pipe', 'ipc'],
    });
    let stderr = '';
    parent.stderr.on('data', (chunk) => {
      stderr += chunk;
    });
    const exited = new Promise((resolve) =>
      parent.once('close', (code, signal) => resolve({ code, signal })),
    );
    const pidFile = path.join(root, 'child.pid');
    for (let i = 0; i < 50 && !existsSync(pidFile); i++) {
      await new Promise((r) => setTimeout(r, 100));
    }
    try {
      assert.ok(existsSync(pidFile), `the consumer suite never started: ${stderr}`);
      const childPid = Number(readFileSync(pidFile, 'utf8'));
      // Windows kill() terminates without delivering signal handlers; IPC exercises the handler there.
      if (process.platform === 'win32') parent.send('interrupt');
      else parent.kill('SIGTERM');

      const result = await exited;
      if (process.platform === 'win32') assert.equal(result.code, 1, stderr);
      else assert.equal(result.signal, 'SIGTERM', stderr);
      assert.deepEqual(copies(root), []);
      assert.throws(() => process.kill(childPid, 0), { code: 'ESRCH' });
    } finally {
      if (parent.exitCode === null && parent.signalCode === null) parent.kill();
      await exited;
    }
  });
});
