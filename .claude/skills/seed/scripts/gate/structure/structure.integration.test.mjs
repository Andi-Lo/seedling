/* eslint-disable */
// The structural check driven through its command line, against scratch repositories with a
// default branch and a feature branch (batch-workflow spec, seam 2).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { DEFAULT_CONFIG } from '../config.mjs';
import { structuralFindings } from './structure.mjs';

const seedEntry = path.resolve(import.meta.dirname, '..', '..', 'seed.mjs');
const CONFIG_PATH = '.seed/config.json';

function git(args, cwd) {
  return execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
}

function writeFiles(repo, relativePaths) {
  for (const relative of relativePaths) {
    mkdirSync(path.dirname(path.join(repo, relative)), { recursive: true });
    writeFileSync(path.join(repo, relative), `${relative}\n`);
  }
}

function numbered(folder, count) {
  return Array.from({ length: count }, (_, i) => `${folder}/file-${i + 1}.mjs`);
}

function writeConfig(repo, config) {
  writeFiles(repo, [CONFIG_PATH]);
  writeFileSync(path.join(repo, CONFIG_PATH), `${JSON.stringify({ structure: config })}\n`);
}

function commitAll(repo, message) {
  git(['add', '-A'], repo);
  git(['commit', '-m', message], repo);
}

function makeRepo({ onDefault = [], onBranch = [], config } = {}) {
  const repo = realpathSync.native(mkdtempSync(path.join(tmpdir(), 'seed-structure-')));
  git(['init', '-b', 'main'], repo);
  git(['config', 'user.email', 'test@example.com'], repo);
  git(['config', 'user.name', 'Test'], repo);
  git(['config', 'commit.gpgsign', 'false'], repo);
  writeFiles(repo, ['README.md', 'src/index.mjs', ...onDefault]);
  if (config) writeConfig(repo, config);
  commitAll(repo, 'Initial');

  git(['checkout', '-b', 'feature'], repo);
  writeFiles(repo, onBranch);
  if (onBranch.length > 0) commitAll(repo, 'Branch work');
  return repo;
}

function check(repo) {
  return execFileSync('node', [seedEntry, 'check-structure'], { cwd: repo, encoding: 'utf8' });
}

function withRepo(options, assertions) {
  const repo = makeRepo(options);
  try {
    assertions(repo);
  } finally {
    rmSync(repo, { recursive: true, force: true });
  }
}

test('a folder the branch added files to, but no more than the limit of 7, passes', () => {
  withRepo({ onBranch: numbered('src/lib', 7) }, (repo) => {
    const output = check(repo);
    assert.doesNotMatch(output, /structure warning:/);
    assert.match(output, /no structural warnings/);
  });
});

test('a folder the branch added more than 7 files to warns, naming the folder, count, and limit', () => {
  withRepo({ onBranch: numbered('src/lib', 8) }, (repo) => {
    assert.match(
      check(repo),
      /structure warning: src\/lib holds 8 entries \(limit 7\), past it on this branch/,
    );
  });
});

test('a folder growing by one file per branch warns on the branch that crosses its limit, and notes on the next', () => {
  withRepo({ onDefault: numbered('src/lib', 7), onBranch: ['src/lib/eighth.mjs'] }, (repo) => {
    const output = check(repo);
    assert.match(
      output,
      /structure warning: src\/lib holds 8 entries \(limit 7\), past it on this branch/,
    );
    assert.doesNotMatch(output, /structure note:/);
  });

  withRepo({ onDefault: numbered('src/lib', 8), onBranch: ['src/lib/ninth.mjs'] }, (repo) => {
    const output = check(repo);
    assert.match(output, /no structural warnings/);
    assert.match(
      output,
      /structure note: src\/lib holds 9 entries \(limit 7\), already past it at the merge-base with 8/,
    );
    assert.match(output, /a note never blocks/);
  });
});

test('a new subfolder that takes a folder past its limit warns', () => {
  withRepo({ onDefault: numbered('src/lib', 7), onBranch: ['src/lib/sub/x.mjs'] }, (repo) => {
    assert.match(
      check(repo),
      /structure warning: src\/lib holds 8 entries \(limit 7\), past it on this branch/,
    );
  });
});

test('a file with a non-ASCII name counts toward its folder', () => {
  withRepo({ onDefault: numbered('src/lib', 7), onBranch: ['src/lib/café.mjs'] }, (repo) => {
    git(['config', 'core.quotePath', 'true'], repo);
    const output = check(repo);
    assert.match(
      output,
      /structure warning: src\/lib holds 8 entries \(limit 7\), past it on this branch/,
    );
    assert.doesNotMatch(output, /new top-level folder/);
  });
});

test('a case-only rename counts once on a case-insensitive filesystem', (t) => {
  withRepo({ onDefault: numbered('src/lib', 7) }, (repo) => {
    if (!existsSync(path.join(repo, 'README.MD'))) {
      t.skip('the filesystem is case-sensitive, so the old name is gone from disk');
      return;
    }
    git(['mv', 'src/lib/file-1.mjs', 'src/lib/File-1.mjs'], repo);
    writeFiles(repo, ['src/lib/eighth.mjs']);
    assert.match(check(repo), /src\/lib holds 8 entries/);
  });
});

test('the repository root is never judged by its entry count', () => {
  const rootFiles = Array.from({ length: 9 }, (_, n) => `config-${n}.json`);
  withRepo({ onDefault: rootFiles.slice(0, 5), onBranch: rootFiles.slice(5) }, (repo) => {
    const output = check(repo);
    assert.match(output, /no structural warnings/);
    assert.doesNotMatch(output, /structure note:/);
  });
});

test('a branch that groups an over-limit folder into subfolders clears it', () => {
  withRepo({ onDefault: numbered('src/lib', 8) }, (repo) => {
    for (const subfolder of ['reads', 'writes']) mkdirSync(path.join(repo, 'src/lib', subfolder));
    for (const [index, file] of numbered('src/lib', 8).entries()) {
      git(['mv', file, `src/lib/${index < 4 ? 'reads' : 'writes'}/${path.basename(file)}`], repo);
    }
    writeFiles(repo, ['src/lib/index.mjs']);
    commitAll(repo, 'Group by sub-concern');
    const output = check(repo);
    assert.match(output, /no structural warnings/);
    assert.doesNotMatch(output, /structure note:/);
  });
});

test('uncommitted files count, staged or untracked, so the check reads work in progress', () => {
  withRepo({}, (repo) => {
    writeFiles(repo, numbered('src/lib', 4));
    git(['add', '-A'], repo);
    writeFiles(repo, ['src/lib/a.mjs', 'src/lib/b.mjs', 'src/lib/c.mjs', 'src/lib/d.mjs']);
    assert.match(check(repo), /src\/lib holds 8 entries/);
  });
});

test('a per-folder override raises that folder’s limit and leaves the default for the rest', () => {
  const config = { defaultLimit: 7, folderLimits: { 'src/lib': 10 }, exempt: [] };
  withRepo(
    { config, onBranch: [...numbered('src/lib', 10), ...numbered('src/other', 8)] },
    (repo) => {
      const output = check(repo);
      assert.doesNotMatch(output, /src\/lib holds/);
      assert.match(output, /src\/other holds 8 entries \(limit 7\)/);
    },
  );

  withRepo({ config, onBranch: numbered('src/lib', 11) }, (repo) => {
    assert.match(check(repo), /src\/lib holds 11 entries \(limit 10\)/);
  });
});

test('an exempt glob silences every folder beneath it, and only those', () => {
  const config = {
    defaultLimit: 7,
    folderLimits: {},
    exempt: [{ glob: 'src/generated/**', reason: 'codegen output' }],
  };
  withRepo(
    {
      config,
      onBranch: [
        ...numbered('src/generated', 9),
        ...numbered('src/generated/deep', 9),
        ...numbered('src/lib', 8),
      ],
    },
    (repo) => {
      const output = check(repo);
      assert.doesNotMatch(output, /src\/generated/);
      assert.match(output, /src\/lib holds 8 entries/);
    },
  );
});

test('a new top-level folder warns; an existing one does not', () => {
  withRepo({ onBranch: ['infra/main.tf', 'src/new.mjs'] }, (repo) => {
    const output = check(repo);
    assert.match(output, /structure warning: infra\/ is a new top-level folder/);
    assert.doesNotMatch(output, /src\/ is a new top-level folder/);
  });
});

test('an exempt glob also covers a new top-level folder', () => {
  const config = {
    defaultLimit: 7,
    folderLimits: {},
    exempt: [{ glob: 'infra/**', reason: 'deployment lives apart from the app' }],
  };
  withRepo({ config, onBranch: ['infra/main.tf'] }, (repo) => {
    assert.match(check(repo), /no structural warnings/);
  });
});

test('a repository without a configuration file falls back to the defaults', () => {
  withRepo({ onBranch: numbered('src/lib', 8) }, (repo) => {
    assert.match(check(repo), /\(limit 7\)/);
  });
});

test('an exemption without a reason silences nothing and is itself reported', () => {
  const config = { defaultLimit: 7, folderLimits: {}, exempt: [{ glob: 'infra/**' }] };
  withRepo({ config, onBranch: ['infra/main.tf'] }, (repo) => {
    const output = check(repo);
    assert.match(output, /structure warning: infra\/ is a new top-level folder/);
    assert.match(output, /structure warning: the exemption for infra\/\*\* gives no reason/);
  });
});

test('the default exemptions cover the Seed bundle in a consumer', () => {
  const addedFiles = Array.from({ length: 9 }, (_, n) => `.claude/skills/seed/docs/doc-${n}.md`);
  const findings = structuralFindings({
    addedFiles,
    baseEntries: (folder) =>
      folder === '.claude/skills/seed/docs'
        ? Array.from({ length: 12 }, (_, n) => `old-${n}.md`)
        : [],
    exists: () => true,
    defaultBranchTopLevel: ['.claude'],
    config: DEFAULT_CONFIG.structure,
  });
  assert.deepEqual(findings, { warnings: [], notes: [] });
});
