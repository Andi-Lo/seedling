import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  splitTopLevelSections,
  migrateClaudeMd,
  migrateClaudeMdFile,
  migrateClaudeMdFromSource,
} from './migrate-claude-md.mjs';
import { applyDist } from './dist-apply.mjs';

const LEGACY_CONTENT =
  '## Agent skills\n\n' +
  '### Findings during implementation\n\n' +
  'Ask the question.\n\n' +
  '## Code quality gates\n\n' +
  'Run the gates.\n';

function makeTempDir() {
  return mkdtempSync(path.join(os.tmpdir(), 'migrate-claude-md-'));
}

test('splitTopLevelSections partitions content by "## " headings, reproducing it in order', () => {
  const sections = splitTopLevelSections(LEGACY_CONTENT);
  assert.deepEqual(
    sections.map((s) => s.heading),
    ['## Agent skills', '## Code quality gates'],
  );
  assert.equal(sections.map((s) => s.text).join(''), LEGACY_CONTENT);
});

test('splitTopLevelSections does not treat "### " subheadings as boundaries', () => {
  const sections = splitTopLevelSections(LEGACY_CONTENT);
  assert.ok(sections[0].text.includes('### Findings during implementation'));
});

test('migrateClaudeMd removes exactly the seedling sections, leaving the consumer sections byte-identical', () => {
  const targetContent =
    '# My project\n\n' +
    'Some intro.\n\n' +
    LEGACY_CONTENT +
    '\n## Our own section\n\nOur own content.\n';

  const result = migrateClaudeMd({ legacyContent: LEGACY_CONTENT, targetContent });

  assert.equal(result.changed, true);
  assert.deepEqual(result.removed, ['## Agent skills', '## Code quality gates']);
  assert.deepEqual(result.unmatched, []);
  assert.equal(
    result.newContent,
    '# My project\n\nSome intro.\n\n\n## Our own section\n\nOur own content.\n',
  );
});

test('migrateClaudeMd leaves the file alone and names a lightly-edited section that does not match exactly', () => {
  const targetContent =
    '## Agent skills\n\n' +
    '### Findings during implementation\n\n' +
    'Ask a slightly different question.\n\n' + // edited
    '## Code quality gates\n\n' +
    'Run the gates.\n';

  const result = migrateClaudeMd({ legacyContent: LEGACY_CONTENT, targetContent });

  assert.equal(result.changed, false);
  assert.deepEqual(result.removed, []);
  assert.deepEqual(result.unmatched, ['## Agent skills']);
  assert.equal(result.newContent, targetContent);
});

test('migrateClaudeMd blocks the whole write when one section is edited even if another matches exactly', () => {
  const targetContent =
    '## Agent skills\n\n' +
    '### Findings during implementation\n\n' +
    'Ask the question.\n\n' +
    '## Code quality gates\n\n' +
    'Run the gates, but slower.\n'; // edited

  const result = migrateClaudeMd({ legacyContent: LEGACY_CONTENT, targetContent });

  assert.equal(result.changed, false);
  assert.deepEqual(result.removed, []);
  assert.deepEqual(result.unmatched, ['## Code quality gates']);
  assert.equal(result.newContent, targetContent);
});

test('migrateClaudeMd reports nothing to do for a CLAUDE.md with no seedling sections', () => {
  const targetContent = 'Our own project instructions, nothing to do with seedling.\n';

  const result = migrateClaudeMd({ legacyContent: LEGACY_CONTENT, targetContent });

  assert.equal(result.changed, false);
  assert.deepEqual(result.removed, []);
  assert.deepEqual(result.unmatched, []);
  assert.equal(result.newContent, targetContent);
});

test('migrateClaudeMd is idempotent: running it again on the already-migrated content finds nothing left', () => {
  const targetContent = '# My project\n\n' + LEGACY_CONTENT + '## Our own section\n\nStuff.\n';
  const once = migrateClaudeMd({ legacyContent: LEGACY_CONTENT, targetContent });
  assert.equal(once.changed, true);

  const twice = migrateClaudeMd({ legacyContent: LEGACY_CONTENT, targetContent: once.newContent });
  assert.equal(twice.changed, false);
  assert.deepEqual(twice.removed, []);
  assert.deepEqual(twice.unmatched, []);
});

test('migrateClaudeMdFile writes the target CLAUDE.md only when something changed', () => {
  const targetDir = makeTempDir();
  try {
    const targetContent = '# My project\n\n' + LEGACY_CONTENT;
    writeFileSync(path.join(targetDir, 'CLAUDE.md'), targetContent);

    const result = migrateClaudeMdFile({ legacyContent: LEGACY_CONTENT, targetDir });

    assert.equal(result.changed, true);
    assert.deepEqual(result.removed, ['## Agent skills', '## Code quality gates']);
    assert.equal(readFileSync(path.join(targetDir, 'CLAUDE.md'), 'utf8'), '# My project\n\n');
  } finally {
    rmSync(targetDir, { recursive: true, force: true });
  }
});

test('migrateClaudeMdFile does not write when there is nothing to migrate', () => {
  const targetDir = makeTempDir();
  try {
    const targetContent = 'Our own project instructions.\n';
    writeFileSync(path.join(targetDir, 'CLAUDE.md'), targetContent);
    const before = readFileSync(path.join(targetDir, 'CLAUDE.md'));

    const result = migrateClaudeMdFile({ legacyContent: LEGACY_CONTENT, targetDir });

    assert.equal(result.changed, false);
    const after = readFileSync(path.join(targetDir, 'CLAUDE.md'));
    assert.deepEqual(before, after);
  } finally {
    rmSync(targetDir, { recursive: true, force: true });
  }
});

test('migrateClaudeMdFile reports nothing to do when the target has no CLAUDE.md at all', () => {
  const targetDir = makeTempDir();
  try {
    const result = migrateClaudeMdFile({ legacyContent: LEGACY_CONTENT, targetDir });
    assert.equal(result.changed, false);
    assert.deepEqual(result.removed, []);
  } finally {
    rmSync(targetDir, { recursive: true, force: true });
  }
});

// A minimal fixture package root: buildDist needs a package.json plus whatever the manifest
// says to copy — mirrors backfill-base.test.mjs's "installed package" fixture shape, per the
// ticket's testing gotcha (a fixture package root, not a real node_modules/seedling).
function makeFixturePackageRoot(claudeMdContent) {
  const packageRoot = makeTempDir();
  writeFileSync(
    path.join(packageRoot, 'package.json'),
    JSON.stringify({ name: 'seedling', version: '0.0.0' }),
  );
  writeFileSync(path.join(packageRoot, 'CLAUDE.md'), claudeMdContent);
  return packageRoot;
}

const FIXTURE_MANIFEST = { copy: ['CLAUDE.md'], stub: {}, merge: 'package.json', mergeKeys: [] };

test('migrateClaudeMdFromSource builds dist from the installed package and migrates against its shipped CLAUDE.md', () => {
  const packageRoot = makeFixturePackageRoot(LEGACY_CONTENT);
  const targetDir = makeTempDir();
  try {
    writeFileSync(
      path.join(targetDir, 'CLAUDE.md'),
      '# My project\n\n' + LEGACY_CONTENT + '## Ours\n\nMine.\n',
    );

    const result = migrateClaudeMdFromSource({
      packageRoot,
      targetDir,
      manifest: FIXTURE_MANIFEST,
    });

    assert.equal(result.changed, true);
    assert.deepEqual(result.removed, ['## Agent skills', '## Code quality gates']);
    assert.equal(
      readFileSync(path.join(targetDir, 'CLAUDE.md'), 'utf8'),
      '# My project\n\n## Ours\n\nMine.\n',
    );
  } finally {
    rmSync(packageRoot, { recursive: true, force: true });
    rmSync(targetDir, { recursive: true, force: true });
  }
});

test('migrateClaudeMdFromSource requires packageRoot and targetDir', () => {
  assert.throws(() => migrateClaudeMdFromSource({ targetDir: makeTempDir() }), /packageRoot/);
  assert.throws(() => migrateClaudeMdFromSource({ packageRoot: makeTempDir() }), /targetDir/);
});

// End to end: apply's own legacy-heading hint (dist-apply.mjs, ticket 10) fires against a
// CLAUDE.md still carrying the seedling sections, and stops firing once this module has
// removed them — the whole point of the command apply's hint sends a consumer to.
const configOnly =
  (...paths) =>
  (filePath) =>
    paths.includes(filePath) ? 'config' : 'unclassified';

test('applyDist stops hinting at "seedling migrate claude-md" once migrateClaudeMdFile has removed the legacy sections', () => {
  const targetDir = makeTempDir();
  try {
    writeFileSync(
      path.join(targetDir, 'CLAUDE.md'),
      '# My project\n\nIntro.\n\n' + LEGACY_CONTENT + '## Ours\n\nMine.\n',
    );

    const before = applyDist({
      distDir: targetDir, // no dist files needed for this check; CLAUDE.md is read from targetDir
      targetDir,
      ref: 'v1.0.0',
      ownershipClassOf: configOnly('CLAUDE.md'),
    });
    assert.equal(before.hints.length, 1);
    assert.match(before.hints[0], /seedling migrate claude-md/);

    const migrated = migrateClaudeMdFile({ legacyContent: LEGACY_CONTENT, targetDir });
    assert.equal(migrated.changed, true);

    const after = applyDist({
      distDir: targetDir,
      targetDir,
      ref: 'v1.0.0',
      ownershipClassOf: configOnly('CLAUDE.md'),
    });
    assert.deepEqual(after.hints, []);
    assert.equal(
      readFileSync(path.join(targetDir, 'CLAUDE.md'), 'utf8'),
      '# My project\n\nIntro.\n\n## Ours\n\nMine.\n',
    );
  } finally {
    rmSync(targetDir, { recursive: true, force: true });
  }
});
