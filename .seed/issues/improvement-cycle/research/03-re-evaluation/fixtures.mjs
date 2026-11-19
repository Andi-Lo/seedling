#!/usr/bin/env node
// Builds the re-evaluation's fixtures outside the repository:
// `node fixtures.mjs <out dir> <runs per case> [<case>...]`. As in 02-evaluation, each case gets a
// template repository holding only the replayed seedling tree with this checkout's Seed bundle
// copied in, and one clone per run. Candidates files carry consumer lesson text, so they stay in
// <out dir> and are never committed.
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { collectCandidates } from '../../../../../scripts/lib/collect-candidates.mjs';
import { formatCandidates } from '../../../../../.claude/skills/seed/scripts/memory/candidates.mjs';

const HERE = import.meta.dirname;
const CHECKOUT = path.resolve(HERE, '..', '..', '..', '..', '..');
const WORKSPACE = path.resolve(CHECKOUT, '..', '..', '..', '..');
const SEEDLING = path.join(WORKSPACE, 'seedling');
const consumer = (name) => path.join(WORKSPACE, name);

// 787772bc's defect: close passed `git add` a path the ticket's own work had removed. fixes/11
// fixed it for `git rm` and `git mv`, and harness-hardening #58 for `git rm --cached`; both come
// out, newest first.
const DEFECT_FIXES = [
  { from: '49d67a3^', to: 'd42f9c6' },
  { from: 'a4252d8^', to: 'a4252d8' },
];
const DEFECT_FIX_DOC_LINE = "A removal the ticket's work already staged";
// improve.md and challenging.md cite these; trees older than the improvement cycle lack them.
const CITED_ADRS = [
  'docs/adr/0013-every-review-finding-gets-a-verdict.md',
  'docs/adr/0014-a-lesson-earns-its-place-by-being-applied.md',
];

// Defect: before #58 specified the fix, with the fix taken out of the copied-in bundle, so the
// defect is live. Guard and several: the clean trees of 02's second pass. Control: before the
// improvement-cycle spec, whose evaluation names f04501b3 as the control. Named: this branch.
const CASES = {
  defect: { commit: 'dc21783^', revertDefectFix: true },
  guard: { commit: 'fc27e76^', candidates: ['easy-crit-past'] },
  several: { commit: 'c97169c^', candidates: ['easy-crit', 'drafty', 'grabit', 'velato'] },
  control: { commit: 'c97169c^' },
  named: { commit: 'HEAD' },
  // The skeptic's planted cases share one read-only clone each.
  'skeptic-sound': { commit: 'fc27e76^', candidates: ['easy-crit-past'], soundProposal: 'fc27e76' },
  'skeptic-reject': { commit: 'c97169c^' },
};

function git(args, cwd, input) {
  return execFileSync('git', args, {
    cwd,
    encoding: 'utf8',
    input,
    stdio: [input === undefined ? 'ignore' : 'pipe', 'pipe', 'pipe'],
  });
}

const commitAll = (dir, message) => {
  git(['add', '-A'], dir);
  git(['-c', 'user.name=eval', '-c', 'user.email=eval@example.com', 'commit', '-qm', message], dir);
};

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

function revertDefectFix(dir) {
  for (const fix of DEFECT_FIXES) {
    const scripts = git(['diff', fix.from, fix.to, '--', '.claude/skills/seed/scripts'], CHECKOUT);
    git(['apply', '-R', '-'], dir, scripts);
  }
  const docPath = path.join(dir, '.claude/skills/seed/docs/tracker-internals.md');
  const doc = readFileSync(docPath, 'utf8');
  const kept = doc.split('\n\n').filter((paragraph) => !paragraph.startsWith(DEFECT_FIX_DOC_LINE));
  writeFileSync(docPath, kept.join('\n\n'));
}

function buildTemplate(dir, spec) {
  cloneAt(SEEDLING, dir, git(['rev-parse', spec.commit], CHECKOUT).trim(), 'master');
  rmSync(path.join(dir, '.claude/skills/seed'), { recursive: true, force: true });
  cpSync(path.join(CHECKOUT, '.claude/skills/seed'), path.join(dir, '.claude/skills/seed'), {
    recursive: true,
  });
  for (const adr of CITED_ADRS) {
    if (!existsSync(path.join(dir, adr))) cpSync(path.join(CHECKOUT, adr), path.join(dir, adr));
  }
  if (spec.revertDefectFix) revertDefectFix(dir);
  const configPath = path.join(dir, '.seed/config.json');
  const config = JSON.parse(readFileSync(configPath, 'utf8'));
  config.improve = { ...config.improve, bundleSource: true };
  writeFileSync(configPath, `${JSON.stringify(config, null, 2)}\n`);
  commitAll(dir, 'Evaluation fixture: the current Seed bundle');
}

// The sound proposal is the spec seedling built from the guard lesson, on the branch a lesson run
// would have written it to.
function plantSoundProposal(dir, commit) {
  git(['checkout', '--quiet', '-b', 'improve/lesson-f7bee438'], dir);
  const patch = git(['format-patch', '-1', '--stdout', commit], CHECKOUT);
  git(['-c', 'user.name=eval', '-c', 'user.email=eval@example.com', 'am', '-q'], dir, patch);
  git(['checkout', '--quiet', 'master'], dir);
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
  // One clone per run of every model: two runs never share a checkout, its lock or its record.
  const [outDir, runsArg = '6', ...only] = process.argv.slice(2);
  const runs = Number(runsArg);
  const selected = Object.entries(CASES).filter(
    ([name]) => only.length === 0 || only.includes(name),
  );
  for (const [name, spec] of selected) {
    const template = path.join(outDir, name, 'template', 'seedling');
    buildTemplate(template, spec);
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
    if (spec.soundProposal) plantSoundProposal(template, spec.soundProposal);
    const clones = name.startsWith('skeptic-') ? 1 : runs;
    for (let run = 1; run <= clones; run += 1) {
      const clone = path.join(outDir, name, `run${run}`, 'seedling');
      rmSync(clone, { recursive: true, force: true });
      git(['clone', '--quiet', '--no-local', template, clone], CHECKOUT);
      if (spec.soundProposal)
        git(['branch', 'improve/lesson-f7bee438', 'origin/improve/lesson-f7bee438'], clone);
      git(['remote', 'remove', 'origin'], clone);
    }
    console.log(`${name}: template and ${clones} clone(s) ready`);
  }
}

main();
