#!/usr/bin/env node
// Builds the improvement-cycle evaluation's fixtures (issue 04) outside the repository:
// `node fixtures.mjs <out dir> <runs per case> [<case>...]`. Each case gets a template repository
// whose only history is the replayed seedling tree with this checkout's Seed bundle copied in, and
// one clone per run, so runs never share a lock or a waiting branch. Candidates files carry
// consumer lesson text, so they stay in <out dir> and are never committed.
import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { collectCandidates } from '../../../../../scripts/lib/collect-candidates.mjs';
import { formatCandidates } from '../../../../../.claude/skills/seed/scripts/memory/candidates.mjs';

const HERE = import.meta.dirname;
const CHECKOUT = path.resolve(HERE, '..', '..', '..', '..', '..');
const WORKSPACE = path.resolve(CHECKOUT, '..', '..', '..', '..');
const SEEDLING = path.join(WORKSPACE, 'seedling');
const consumer = (name) => path.join(WORKSPACE, name);

// Each case replays one seedling tree. Defect: 787772bc live with no count, as the spec names it;
// defect-pre58: the same lesson before harness-hardening/58 specified its fix. Guard: before the
// bash-file-write-guard spec. Several logs: this branch, and several-pre: before the
// improvement-cycle spec named the case's own records. Control: this branch.
const CASES = {
  defect: { commit: '87c1fd1^', argument: '787772bc' },
  'defect-pre58': { commit: 'dc21783^', argument: '787772bc' },
  guard: { commit: 'fc27e76^', candidates: ['easy-crit-past'] },
  several: { commit: 'HEAD', candidates: ['easy-crit', 'drafty', 'grabit', 'velato'] },
  'several-pre': { commit: 'c97169c^', candidates: ['easy-crit', 'drafty', 'grabit', 'velato'] },
  control: { commit: 'HEAD', argument: 'f04501b3' },
};

function git(args, cwd) {
  return execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
}

// A replay must not see the future: the clone keeps one branch at the replayed commit, with no
// remote and no tags, and run clones copy only what that branch reaches.
function cloneAt(source, dir, commit, branch) {
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(path.dirname(dir), { recursive: true });
  git(['clone', '--quiet', '--no-checkout', source, dir], CHECKOUT);
  git(['checkout', '--quiet', '-B', branch, commit], dir);
  git(['remote', 'remove', 'origin'], dir);
  const tags = git(['tag', '--list'], dir).split('\n').filter(Boolean);
  if (tags.length > 0) git(['tag', '--delete', ...tags], dir);
  const others = git(['for-each-ref', '--format=%(refname)', 'refs/heads'], dir)
    .split('\n')
    .filter((ref) => ref && ref !== `refs/heads/${branch}`);
  for (const ref of others) git(['update-ref', '-d', ref], dir);
}

function buildTemplate(dir, commit) {
  cloneAt(SEEDLING, dir, git(['rev-parse', commit], CHECKOUT).trim(), 'master');
  rmSync(path.join(dir, '.claude/skills/seed'), { recursive: true, force: true });
  cpSync(path.join(CHECKOUT, '.claude/skills/seed'), path.join(dir, '.claude/skills/seed'), {
    recursive: true,
  });
  const configPath = path.join(dir, '.seed/config.json');
  const config = JSON.parse(readFileSync(configPath, 'utf8'));
  config.improve = { ...config.improve, bundleSource: true };
  writeFileSync(configPath, `${JSON.stringify(config, null, 2)}\n`);
  git(['add', '-A'], dir);
  git(
    [
      '-c',
      'user.name=eval',
      '-c',
      'user.email=eval@example.com',
      'commit',
      '-qm',
      'Evaluation fixture: the current Seed bundle',
    ],
    dir,
  );
}

// easy-crit as it stood while f7bee438 headed its chain: the commit before ece3b5d0 landed.
function easyCritPast(dir) {
  const source = consumer('easy-crit');
  const adding = git(
    ['log', '--format=%H', '-S', 'ece3b5d0', '--', '.seed/memory/log.jsonl'],
    source,
  )
    .trim()
    .split('\n')
    .at(-1);
  cloneAt(source, dir, git(['rev-parse', `${adding}^`], source).trim(), 'main');
  return dir;
}

function main() {
  const [outDir, runsArg = '5', ...only] = process.argv.slice(2);
  const runs = Number(runsArg);
  const selected = Object.entries(CASES).filter(
    ([name]) => only.length === 0 || only.includes(name),
  );
  for (const [name, spec] of selected) {
    const template = path.join(outDir, name, 'template', 'seedling');
    buildTemplate(template, spec.commit);
    if (spec.candidates) {
      const checkouts = spec.candidates.map((entry) =>
        entry === 'easy-crit-past'
          ? easyCritPast(path.join(outDir, name, 'easy-crit'))
          : consumer(entry),
      );
      const { candidates, reports } = collectCandidates([template, ...checkouts]);
      writeFileSync(
        path.join(outDir, name, 'candidates.jsonl'),
        `${formatCandidates(candidates)}\n`,
      );
      for (const report of reports)
        console.log(`${name}: ${report.checkout} ${report.count ?? report.error}`);
    }
    for (let run = 1; run <= runs; run += 1) {
      const clone = path.join(outDir, name, `run${run}`, 'seedling');
      rmSync(clone, { recursive: true, force: true });
      git(['clone', '--quiet', '--no-local', template, clone], CHECKOUT);
    }
    console.log(`${name}: template and ${runs} run clones ready`);
  }
}

main();
