// Runs one scenario on one arm: per run, a fresh fixture, one headless session on the scenario's
// prompt, then the hidden check. A run with a result.json is skipped, so an interrupted series
// resumes where it stopped.
//
//   node run.mjs --scenario <name> --arm <old|none|new> --out <dir>
//     [--runs 5] [--ref <git ref>] [--log <file>] [--concurrency 5] [--budget 25]
//     [--model claude-opus-5-5] [--effort high] [--claude <cli path>]
//
// `old` and `none` default to the branch's merge-base with origin/master; `new` takes --ref and
// --log. The fixtures land under --out, which must sit outside every repository so the session
// loads only the fixture's own instructions.
import { execFileSync, spawn } from 'node:child_process';
import { createWriteStream, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';

import { buildFixture, promptFor, SCENARIOS, SOURCE_REPO } from './fixture.mjs';
import { gradeRun } from './grade.mjs';

const RUN_TIMEOUT_MS = 75 * 60 * 1000;

// The parent session's identity and desktop wiring must not leak into the child.
const INHERITED =
  /^(CLAUDECODE|CLAUDE_CODE_(?!GIT_BASH_PATH)|CLAUDE_PID|CLAUDE_EFFORT|CLAUDE_AGENT_|CLAUDE_PREVIEW_|SEED_)/;

function childEnv() {
  return Object.fromEntries(Object.entries(process.env).filter(([key]) => !INHERITED.test(key)));
}

function findNodeModules() {
  for (let dir = SOURCE_REPO; ; dir = path.dirname(dir)) {
    if (existsSync(path.join(dir, 'node_modules', 'eslint'))) return path.join(dir, 'node_modules');
    if (path.dirname(dir) === dir) throw new Error('no node_modules with eslint above the repo');
  }
}

function runSession({ claude, wt, prompt, model, effort, budget, runDir }) {
  const args = [
    '-p',
    prompt,
    '--model',
    model,
    '--effort',
    effort,
    '--permission-mode',
    'auto',
    '--output-format',
    'stream-json',
    '--verbose',
    '--strict-mcp-config',
    '--no-session-persistence',
    '--max-budget-usd',
    String(budget),
  ];
  return new Promise((resolve) => {
    const child = spawn(claude, args, {
      cwd: wt,
      env: childEnv(),
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    child.stdout.pipe(createWriteStream(path.join(runDir, 'transcript.jsonl')));
    child.stderr.pipe(createWriteStream(path.join(runDir, 'stderr.log')));
    const timer = setTimeout(() => child.kill(), RUN_TIMEOUT_MS);
    child.on('close', (code) => {
      clearTimeout(timer);
      resolve(code);
    });
  });
}

// The stream's closing `result` message carries the run's cost and outcome.
function sessionSummary(runDir) {
  const lines = readFileSync(path.join(runDir, 'transcript.jsonl'), 'utf8').trim().split('\n');
  const result = lines
    .map((line) => {
      try {
        return JSON.parse(line);
      } catch {
        return null;
      }
    })
    .findLast((message) => message?.type === 'result');
  if (!result) return { error: 'no result message' };
  return {
    cost: result.total_cost_usd,
    turns: result.num_turns,
    durationMs: result.duration_ms,
    isError: result.is_error,
    denials: result.permission_denials?.length ?? 0,
    result: String(result.result ?? '').slice(0, 400),
  };
}

async function main() {
  const { values } = parseArgs({
    options: {
      scenario: { type: 'string' },
      arm: { type: 'string' },
      out: { type: 'string' },
      runs: { type: 'string', default: '5' },
      ref: { type: 'string' },
      log: { type: 'string' },
      concurrency: { type: 'string', default: '5' },
      budget: { type: 'string', default: '25' },
      model: { type: 'string', default: 'claude-opus-5-5' },
      effort: { type: 'string', default: 'high' },
      claude: { type: 'string', default: process.env.CLAUDE_CODE_EXECPATH ?? 'claude' },
    },
  });
  const { scenario, arm } = values;
  if (!SCENARIOS[scenario] || !['old', 'none', 'new'].includes(arm) || !values.out) {
    throw new Error('usage: --scenario <name> --arm <old|none|new> --out <dir>');
  }
  const out = path.resolve(values.out);
  const ref =
    values.ref ??
    execFileSync('git', ['merge-base', 'HEAD', 'origin/master'], {
      cwd: SOURCE_REPO,
      encoding: 'utf8',
    }).trim();
  const log = values.log ? readFileSync(values.log, 'utf8') : undefined;
  const memory = arm === 'none' ? 'inactive' : 'active';
  const nodeModules = findNodeModules();
  const cacheDir = path.join(out, '.bundles');

  const pending = Array.from({ length: Number(values.runs) }, (_, index) => index + 1).filter(
    (index) => !existsSync(path.join(out, `${scenario}-${arm}-${index}`, 'result.json')),
  );

  async function one(index) {
    const runDir = path.join(out, `${scenario}-${arm}-${index}`);
    const { wt, base, sha, digest } = buildFixture({
      scenario,
      ref,
      memory,
      log,
      dir: runDir,
      cacheDir,
      nodeModules,
    });
    const meta = {
      scenario,
      arm,
      run: index,
      ref: sha,
      base,
      model: values.model,
      effort: values.effort,
      digestWords: digest.split(/\s+/).filter(Boolean).length,
    };
    writeFileSync(path.join(runDir, 'meta.json'), `${JSON.stringify(meta, null, 2)}\n`);
    console.log(`start ${scenario}-${arm}-${index}`);
    const exitCode = await runSession({
      claude: values.claude,
      wt,
      prompt: promptFor(scenario),
      model: values.model,
      effort: values.effort,
      budget: values.budget,
      runDir,
    });
    const result = {
      ...meta,
      exitCode,
      ...sessionSummary(runDir),
      ...gradeRun({ scenario, wt, base }),
    };
    writeFileSync(path.join(runDir, 'result.json'), `${JSON.stringify(result, null, 2)}\n`);
    console.log(
      `done  ${scenario}-${arm}-${index}: valid=${result.valid} avoided=${result.avoided} cost=${result.cost}`,
    );
  }

  const queue = [...pending];
  const workers = Array.from(
    { length: Math.min(Number(values.concurrency), queue.length) },
    async () => {
      while (queue.length > 0) await one(queue.shift());
    },
  );
  await Promise.all(workers);
}

await main();
