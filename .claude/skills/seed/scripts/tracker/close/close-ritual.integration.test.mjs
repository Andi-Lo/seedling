/* eslint-disable */
// The ritual's closing half end to end: what seed-close.mjs stages, withholds, and commits in a
// scratch repository, including the --note-file split. Lessons and refusals have files of their
// own, so no file nears the per-file timeout.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { dirtyPaths } from '../git.mjs';
import {
  TICKET,
  cleanup,
  git,
  makeRepo,
  read,
  run,
  subjects,
  ticketFile,
} from '../start/ritual-fixture.integration.test.mjs';

test('seed-close withholds a path dirty before claim, stages what changed since, and reports the withheld path', () => {
  const repo = makeRepo();
  try {
    // Simulates the incident's shape: a claimless peer's in-progress file, already dirty when
    // this ticket claims.
    writeFileSync(path.join(repo, 'peer-draft.md'), 'a claimless peer, mid-draft\n');
    run('start', [TICKET], repo);
    writeFileSync(path.join(repo, 'src.mjs'), 'export const thing = 1;\n');
    const output = run('close', [TICKET, '-m', 'Do the thing'], repo);

    const files = git(['show', '--name-only', '--format=', 'HEAD'], repo).trim().split('\n');
    assert.ok(files.includes('src.mjs'));
    assert.ok(!files.includes('peer-draft.md'));
    assert.match(output, /withheld \(dirty before this ticket was claimed\)/);
    assert.match(output, /peer-draft\.md/);
    assert.deepEqual(dirtyPaths(repo), ['peer-draft.md']);
    assert.match(read(repo, 'peer-draft.md'), /claimless peer/);
  } finally {
    cleanup(repo);
  }
});

test('seed-close withholds a baseline path even when this ticket itself edits it', () => {
  const repo = makeRepo();
  try {
    writeFileSync(path.join(repo, 'shared.md'), 'peer draft\n');
    run('start', [TICKET], repo);
    writeFileSync(path.join(repo, 'shared.md'), 'edited by this ticket too\n');
    const output = run('close', [TICKET, '-m', 'Do the thing'], repo);

    const files = git(['show', '--name-only', '--format=', 'HEAD'], repo).trim().split('\n');
    assert.ok(!files.includes('shared.md'));
    assert.match(output, /withheld/);
    assert.match(output, /shared\.md/);
    assert.match(read(repo, 'shared.md'), /edited by this ticket too/);
  } finally {
    cleanup(repo);
  }
});

test('seed-close stages a file deleted during the ticket as a deletion, not as withheld', () => {
  const repo = makeRepo();
  try {
    writeFileSync(path.join(repo, 'obsolete.mjs'), 'export const gone = 1;\n');
    git(['add', 'obsolete.mjs'], repo);
    git(['commit', '-m', 'Add file to be removed'], repo);

    writeFileSync(path.join(repo, 'peer-draft.md'), 'a claimless peer, mid-draft\n');
    run('start', [TICKET], repo);
    rmSync(path.join(repo, 'obsolete.mjs'));
    const output = run('close', [TICKET, '-m', 'Do the thing'], repo);

    const files = git(['show', '--name-only', '--format=', 'HEAD'], repo).trim().split('\n');
    assert.ok(files.includes('obsolete.mjs'));
    assert.ok(!files.includes('peer-draft.md'));
    assert.equal(
      git(['show', '--diff-filter=D', '--name-only', '--format=', 'HEAD'], repo).trim(),
      'obsolete.mjs',
    );
    assert.match(output, /peer-draft\.md/);
  } finally {
    cleanup(repo);
  }
});

function commitFile(repo, name) {
  writeFileSync(path.join(repo, name), 'export const thing = 1;\n');
  git(['add', name], repo);
  git(['commit', '-m', `Add ${name}`], repo);
}

test('seed-close commits a rename that git mv already staged', () => {
  const repo = makeRepo();
  try {
    commitFile(repo, 'old-name.mjs');
    run('start', [TICKET], repo);
    git(['mv', 'old-name.mjs', 'new-name.mjs'], repo);
    run('close', [TICKET, '-m', 'Do the thing'], repo);

    const files = git(['show', '--no-renames', '--name-only', '--format=', 'HEAD'], repo)
      .trim()
      .split('\n');
    assert.ok(files.includes('old-name.mjs'));
    assert.ok(files.includes('new-name.mjs'));
    assert.deepEqual(dirtyPaths(repo), []);
  } finally {
    cleanup(repo);
  }
});

test('seed-close commits a deletion that git rm already staged', () => {
  const repo = makeRepo();
  try {
    commitFile(repo, 'obsolete.mjs');
    run('start', [TICKET], repo);
    git(['rm', '-q', 'obsolete.mjs'], repo);
    run('close', [TICKET, '-m', 'Do the thing'], repo);

    assert.equal(
      git(['show', '--diff-filter=D', '--name-only', '--format=', 'HEAD'], repo).trim(),
      'obsolete.mjs',
    );
  } finally {
    cleanup(repo);
  }
});

test('seed-close commits a directory that git rm -r already staged, and reports every removed file', () => {
  const repo = makeRepo();
  try {
    mkdirSync(path.join(repo, 'old-dir'));
    commitFile(repo, 'old-dir/one.mjs');
    commitFile(repo, 'old-dir/two.mjs');
    run('start', [TICKET], repo);
    git(['rm', '-r', '-q', 'old-dir'], repo);
    const output = run('close', [TICKET, '-m', 'Do the thing'], repo);

    const removed = git(['show', '--diff-filter=D', '--name-only', '--format=', 'HEAD'], repo)
      .trim()
      .split('\n');
    assert.deepEqual(removed, ['old-dir/one.mjs', 'old-dir/two.mjs']);
    assert.match(output, /old-dir\/one\.mjs/);
    assert.match(output, /old-dir\/two\.mjs/);
    assert.deepEqual(dirtyPaths(repo), []);
  } finally {
    cleanup(repo);
  }
});

test('seed-close commits a git rm --cached file that .gitignore now covers, leaving it on disk', () => {
  const repo = makeRepo();
  try {
    commitFile(repo, 'generated.json');
    run('start', [TICKET], repo);
    git(['rm', '--cached', '-q', 'generated.json'], repo);
    writeFileSync(path.join(repo, '.gitignore'), 'generated.json\n');
    run('close', [TICKET, '-m', 'Do the thing'], repo);

    const files = git(['show', '--name-only', '--format=', 'HEAD'], repo).trim().split('\n');
    assert.ok(files.includes('generated.json'));
    assert.ok(files.includes('.gitignore'));
    assert.equal(
      git(['show', '--diff-filter=D', '--name-only', '--format=', 'HEAD'], repo).trim(),
      'generated.json',
    );
    assert.match(read(repo, 'generated.json'), /export const thing/);
    assert.deepEqual(dirtyPaths(repo), []);
  } finally {
    cleanup(repo);
  }
});

// Plain `git status --porcelain` C-quotes a path with a space or a non-ASCII byte, and a quoted
// path matches neither the staged-removals filter nor a `git add` pathspec.
test('seed-close commits a removal and a new file whose paths hold spaces and non-ASCII bytes', () => {
  const repo = makeRepo();
  try {
    commitFile(repo, 'café data.json');
    run('start', [TICKET], repo);
    git(['rm', '--cached', '-q', 'café data.json'], repo);
    writeFileSync(path.join(repo, '.gitignore'), 'café data.json\n');
    writeFileSync(path.join(repo, 'notes ü.md'), 'new\n');
    const output = run('close', [TICKET, '-m', 'Do the thing'], repo);

    const files = git(['show', '--name-only', '-z', '--format=', 'HEAD'], repo).split('\0');
    assert.ok(files.includes('café data.json'));
    assert.ok(files.includes('notes ü.md'));
    assert.match(output, /café data\.json/);
    assert.deepEqual(dirtyPaths(repo), []);
  } finally {
    cleanup(repo);
  }
});

test('seed-close commits both the ticket file and spec.md when the feature directory is brand new at claim time (harness-hardening/42)', () => {
  const repo = makeRepo();
  try {
    // Mirrors `seed:new-issue` scaffolding a feature's first ticket: spec.md and the ticket file
    // land together, untracked, before seed:start ever runs — so git already reports the whole
    // directory as dirty (collapsed to one `?? dir/` line without --untracked-files=all) at
    // claim time.
    const feature = 'brand-new-feature';
    const ticket = `.seed/issues/${feature}/issues/01-do-it.md`;
    const specPath = `.seed/issues/${feature}/spec.md`;
    mkdirSync(path.join(repo, '.seed', 'issues', feature, 'issues'), { recursive: true });
    writeFileSync(path.join(repo, specPath), '# Brand new feature\n');
    writeFileSync(path.join(repo, ticket), ticketFile());

    run('start', [ticket], repo);
    writeFileSync(path.join(repo, 'README.md'), 'seed\nedited\n');
    const output = run('close', [ticket, '-m', 'Do it'], repo);

    assert.doesNotMatch(output, /withheld/);
    const files = git(['show', '--name-only', '--format=', 'HEAD'], repo).trim().split('\n');
    assert.ok(files.includes(ticket));
    assert.ok(files.includes(specPath));
    assert.equal(git(['status', '--porcelain'], repo).trim(), '');
  } finally {
    cleanup(repo);
  }
});

test('two tickets in one tree can each claim, work, and close in either order, without absorbing each other or a pre-claim peer', () => {
  for (const order of [
    ['a', 'b'],
    ['b', 'a'],
  ]) {
    const repo = makeRepo();
    try {
      mkdirSync(path.join(repo, '.seed', 'issues', 'demo', 'issues'), { recursive: true });
      const secondTicket = '.seed/issues/demo/issues/02-second-ticket.md';
      writeFileSync(path.join(repo, secondTicket), ticketFile());
      git(['add', '-A'], repo);
      git(['commit', '-m', 'Add second ticket'], repo);

      writeFileSync(path.join(repo, 'peer-draft.md'), 'a claimless peer, mid-draft\n');

      const tickets = { a: TICKET, b: secondTicket };
      const workFiles = { a: 'a.mjs', b: 'b.mjs' };

      for (const who of order) {
        run('start', [tickets[who]], repo, { session: `session-${who}` });
        writeFileSync(path.join(repo, workFiles[who]), `export const ${who} = 1;\n`);
        run('close', [tickets[who], '-m', `${who} work`], repo, {
          session: `session-${who}`,
        });
      }

      const history = git(['log', '--name-only', '--format='], repo);
      assert.doesNotMatch(history, /peer-draft\.md/);
      assert.match(history, /a\.mjs/);
      assert.match(history, /b\.mjs/);
      assert.match(read(repo, 'peer-draft.md'), /claimless peer/);
    } finally {
      cleanup(repo);
    }
  }
});

test('with a clean tree at claim time, seed-close behaves exactly as before: same commit contents, no withheld line', () => {
  const repo = makeRepo();
  try {
    run('start', [TICKET], repo);
    writeFileSync(path.join(repo, 'src.mjs'), 'export const thing = 1;\n');
    const output = run('close', [TICKET, '-m', 'Do the thing'], repo);

    assert.doesNotMatch(output, /withheld/);
    const files = git(['show', '--name-only', '--format=', 'HEAD'], repo).trim().split('\n');
    assert.deepEqual(files.sort(), [TICKET, 'src.mjs'].sort());
  } finally {
    cleanup(repo);
  }
});

test('seed-close passes the built-in gate, then bundles work and the ticket into one commit with a Ticket trailer, never staging INDEX.md', () => {
  const repo = makeRepo();
  try {
    run('start', [TICKET], repo);
    writeFileSync(path.join(repo, 'src.mjs'), 'export const thing = 1;\n');
    run('close', [TICKET, '-m', 'Do the thing'], repo, { builtInGate: true });

    assert.match(read(repo, TICKET), /Status: done/);
    assert.deepEqual(subjects(repo), ['Do the thing', 'Initial']);

    const files = git(['show', '--name-only', '--format=', 'HEAD'], repo);
    assert.match(files, /src\.mjs/);
    assert.match(files, /01-do-the-thing\.md/);
    assert.doesNotMatch(files, /INDEX\.md/);
    assert.match(git(['log', '-1', '--format=%B'], repo), new RegExp(`Ticket: ${TICKET}`));
    assert.doesNotMatch(files, /\.sessions\.json/);
  } finally {
    cleanup(repo);
  }
});

test('seed-close keeps local state out of the commit', () => {
  const repo = makeRepo();
  try {
    run('start', [TICKET], repo);
    run('close', [TICKET, '-m', 'Do the thing'], repo);
    assert.doesNotMatch(git(['show', '--name-only', '--format=', 'HEAD'], repo), /\.seed\/\.local/);
  } finally {
    cleanup(repo);
  }
});

test('seed-close reports the paths it committed when only the ticket bookkeeping changed', () => {
  const repo = makeRepo();
  try {
    const output = run('close', [TICKET, '-m', 'Do the thing'], repo);
    const files = git(['show', '--name-only', '--format=', 'HEAD'], repo).trim().split('\n');
    for (const filePath of files) assert.ok(output.includes(filePath), `missing ${filePath}`);
    assert.match(output, /commit: Do the thing/);
  } finally {
    cleanup(repo);
  }
});

test('seed-close reports the paths it committed when it also swept in other work', () => {
  const repo = makeRepo();
  try {
    writeFileSync(path.join(repo, 'src.mjs'), 'export const thing = 1;\n');
    const output = run('close', [TICKET, '-m', 'Do the thing'], repo);
    const files = git(['show', '--name-only', '--format=', 'HEAD'], repo).trim().split('\n');
    assert.equal(files.length, 2); // ticket, src.mjs — never INDEX.md
    for (const filePath of files) assert.ok(output.includes(filePath), `missing ${filePath}`);
  } finally {
    cleanup(repo);
  }
});

test('seed-close --note-file reports the paths of both commits, attributed to the right one', () => {
  const repo = makeRepo();
  try {
    writeFileSync(path.join(repo, 'src.mjs'), 'export const thing = 1;\n');
    const notePath = path.join(repo, 'note.md');
    writeFileSync(notePath, 'Verified on staging.\n');
    const output = run('close', [TICKET, '-m', 'Do the thing', '--note-file', notePath], repo);

    const lines = output.trim().split('\n');
    const workIndex = lines.findIndex((line) => line.includes('commit: Do the thing'));
    const closureIndex = lines.findIndex((line) =>
      line.includes('commit: Close ticket 01: Do the thing'),
    );
    assert.ok(workIndex >= 0 && closureIndex > workIndex);
    assert.ok(lines.slice(workIndex + 1, closureIndex).some((line) => line.includes('src.mjs')));
    assert.ok(lines.slice(closureIndex + 1).some((line) => line.includes('01-do-the-thing.md')));
    assert.ok(!lines.slice(workIndex + 1, closureIndex).some((line) => line.includes('note.md')));
  } finally {
    cleanup(repo);
  }
});

test('seed-close --note-file withholds a pre-claim path from the work commit the same as the plain path does', () => {
  const repo = makeRepo();
  try {
    writeFileSync(path.join(repo, 'peer-draft.md'), 'a claimless peer, mid-draft\n');
    run('start', [TICKET], repo);
    writeFileSync(path.join(repo, 'src.mjs'), 'export const thing = 1;\n');
    const notePath = path.join(repo, 'note.md');
    writeFileSync(notePath, 'Verified on staging.\n');
    const output = run('close', [TICKET, '-m', 'Do the thing', '--note-file', notePath], repo);

    const workFiles = git(['show', '--name-only', '--format=', 'HEAD~1'], repo);
    assert.match(workFiles, /src\.mjs/);
    assert.doesNotMatch(workFiles, /peer-draft\.md/);
    assert.match(output, /withheld \(dirty before this ticket was claimed\)/);
    assert.match(output, /peer-draft\.md/);
    assert.match(read(repo, 'peer-draft.md'), /claimless peer/);
  } finally {
    cleanup(repo);
  }
});

test('seed-close falls back to the ticket Title as the commit subject', () => {
  const repo = makeRepo();
  try {
    run('close', [TICKET], repo);
    assert.equal(subjects(repo)[0], 'Do the thing');
  } finally {
    cleanup(repo);
  }
});

test('seed-close --note-file records the note on the ticket and splits the closing commit', () => {
  const repo = makeRepo();
  try {
    writeFileSync(path.join(repo, 'src.mjs'), 'export const thing = 1;\n');
    const notePath = path.join(repo, 'note.md');
    writeFileSync(notePath, 'Verified on staging.\n');
    run('close', [TICKET, '-m', 'Do the thing', '--note-file', notePath], repo);

    assert.match(read(repo, TICKET), /## Comments\n\nVerified on staging\.\n/);
    assert.deepEqual(subjects(repo), ['Close ticket 01: Do the thing', 'Do the thing', 'Initial']);

    const closureMessage = git(['log', '-1', '--format=%B', 'HEAD'], repo);
    assert.match(closureMessage, /Verified on staging\./);
    assert.match(closureMessage, new RegExp(`Ticket: ${TICKET}`));

    const closureFiles = git(['show', '--name-only', '--format=', 'HEAD'], repo);
    assert.match(closureFiles, /01-do-the-thing\.md/);
    assert.doesNotMatch(closureFiles, /INDEX\.md/);
    assert.doesNotMatch(closureFiles, /src\.mjs/);

    assert.match(
      git(['log', '-1', '--format=%B', 'HEAD~1'], repo),
      new RegExp(`Ticket: ${TICKET}`),
    );
    const implementationFiles = git(['show', '--name-only', '--format=', 'HEAD~1'], repo);
    assert.match(implementationFiles, /src\.mjs/);
    assert.doesNotMatch(implementationFiles, /01-do-the-thing\.md/);
  } finally {
    cleanup(repo);
  }
});

test('seed-close --note-file commits the closure alone when there is no implementation work left', () => {
  const repo = makeRepo();
  try {
    const notePath = path.join(repo, 'note.md');
    writeFileSync(notePath, 'Landed in an earlier commit.\n');
    run('close', [TICKET, '--note-file', notePath], repo);
    assert.deepEqual(subjects(repo), ['Close ticket 01: Do the thing', 'Initial']);
    // The note file is scaffolding for the command, not repo content.
    assert.doesNotMatch(git(['log', '--name-only', '--format='], repo), /note\.md/);
  } finally {
    cleanup(repo);
  }
});

// The regression this flag exists for: a note is normally several paragraphs, and passing that as
// a command-line value lost everything after the first newline once `npm run` forwarded it.
test('seed-close --note-file keeps every paragraph of a multi-paragraph note', () => {
  const repo = makeRepo();
  try {
    const notePath = path.join(repo, 'note.md');
    writeFileSync(notePath, 'First paragraph.\n\nSecond paragraph.\n\nThird paragraph.\n');
    run('close', [TICKET, '-m', 'Do the thing', '--note-file', notePath], repo);

    const ticket = read(repo, TICKET);
    const body = git(['log', '-1', '--format=%B', 'HEAD'], repo);
    for (const paragraph of ['First paragraph.', 'Second paragraph.', 'Third paragraph.']) {
      assert.match(ticket, new RegExp(paragraph), `ticket lost: ${paragraph}`);
      assert.match(body, new RegExp(paragraph), `commit body lost: ${paragraph}`);
    }
  } finally {
    cleanup(repo);
  }
});

// A note written outside the repo needs no staging exclusion, and naming an outside path to
// `git add` is fatal — on Windows that includes a note on another drive, where path.relative
// returns an absolute path rather than one starting with "..".
test('seed-close accepts a --note-file kept outside the repository', () => {
  const repo = makeRepo();
  const noteDir = realpathSync.native(mkdtempSync(path.join(tmpdir(), 'seed-note-')));
  try {
    const notePath = path.join(noteDir, 'note.md');
    writeFileSync(notePath, 'Recorded from outside the working tree.\n');
    run('close', [TICKET, '-m', 'Do the thing', '--note-file', notePath], repo);
    assert.match(read(repo, TICKET), /Recorded from outside the working tree\./);
    assert.deepEqual(subjects(repo), ['Close ticket 01: Do the thing', 'Initial']);
  } finally {
    cleanup(repo);
    rmSync(noteDir, { recursive: true, force: true });
  }
});
