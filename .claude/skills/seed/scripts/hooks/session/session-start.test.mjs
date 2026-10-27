/* eslint-disable */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {
  meetsRequiredNodeVersion,
  planSessionStart,
  dependencyOwnerRoot,
} from './session-start.mjs';

test('meetsRequiredNodeVersion compares major versions only', () => {
  assert.equal(meetsRequiredNodeVersion('v22.1.0', '22'), true);
  assert.equal(meetsRequiredNodeVersion('v20.0.0', '22'), false);
});

test('meetsRequiredNodeVersion is permissive when either version fails to parse', () => {
  assert.equal(meetsRequiredNodeVersion('not-a-version', '22'), true);
  assert.equal(meetsRequiredNodeVersion('v22.1.0', 'not-a-version'), true);
});

test('ok when Node version satisfies .nvmrc and the dependency probe resolves', async () => {
  const result = await planSessionStart({
    nodeVersion: 'v22.1.0',
    requiredNodeVersion: '22',
    probeDependency: async () => {},
  });
  assert.deepEqual(result, { ok: true });
});

test('reports a stale Node version and names npm run setup', async () => {
  const result = await planSessionStart({
    nodeVersion: 'v18.0.0',
    requiredNodeVersion: '22',
    probeDependency: async () => {},
  });
  assert.equal(result.ok, false);
  assert.match(result.message, /Node 22\+ is required.*v18\.0\.0/);
  assert.match(result.message, /npm run setup/);
});

test('reports missing dependencies when the probe throws', async () => {
  const result = await planSessionStart({
    nodeVersion: 'v22.1.0',
    requiredNodeVersion: '22',
    probeDependency: async () => {
      throw new Error("Cannot find package 'prettier'");
    },
  });
  assert.equal(result.ok, false);
  assert.match(result.message, /Dependencies are not installed/);
  assert.match(result.message, /npm run setup/);
});

test('reports both problems together when both are present', async () => {
  const result = await planSessionStart({
    nodeVersion: 'v18.0.0',
    requiredNodeVersion: '22',
    probeDependency: async () => {
      throw new Error('nope');
    },
  });
  assert.equal(result.ok, false);
  assert.match(result.message, /Node 22\+ is required/);
  assert.match(result.message, /Dependencies are not installed/);
});

test('skips the Node version check when no required version is given', async () => {
  const result = await planSessionStart({
    nodeVersion: 'v18.0.0',
    requiredNodeVersion: null,
    probeDependency: async () => {},
  });
  assert.deepEqual(result, { ok: true });
});

const WORKTREE = path.resolve('/repo/.claude/worktrees/feature');
const OWNER = path.resolve('/repo');

function fakeFiles(files) {
  const byPath = new Map(Object.entries(files).map(([p, c]) => [path.resolve(p), c]));
  return (filePath) => byPath.get(path.resolve(filePath)) ?? null;
}

function inheritedFixture({ workspaces = false, lockfiles = ['lock-v1', 'lock-v1'] } = {}) {
  const pkg = workspaces ? { workspaces: ['packages/*'] } : { name: 'repo' };
  return {
    nodeVersion: 'v22.1.0',
    requiredNodeVersion: '22',
    repoRoot: WORKTREE,
    probeDependency: async () => {},
    probeDependencyOwner: () => OWNER,
    readFile: fakeFiles({
      [path.join(WORKTREE, 'package.json')]: JSON.stringify(pkg),
      [path.join(WORKTREE, 'package-lock.json')]: lockfiles[0],
      [path.join(OWNER, 'package-lock.json')]: lockfiles[1],
    }),
  };
}

test('ok when the resolved node_modules belongs to the repo root itself', async () => {
  const result = await planSessionStart({
    ...inheritedFixture({ workspaces: true, lockfiles: ['a', 'b'] }),
    probeDependencyOwner: () => WORKTREE,
    installDependencies: () => assert.fail('must not install'),
  });
  assert.deepEqual(result, { ok: true });
});

test('stays silent on an inherited tree when the lockfiles match and there are no workspaces', async () => {
  const result = await planSessionStart({
    ...inheritedFixture(),
    installDependencies: () => assert.fail('must not install'),
  });
  assert.deepEqual(result, { ok: true });
});

test('installs into the worktree when the repo declares workspaces, announcing first', async () => {
  const events = [];
  const result = await planSessionStart({
    ...inheritedFixture({ workspaces: true }),
    announce: (text) => events.push(['announce', text]),
    installDependencies: ({ cwd }) => {
      events.push(['install', cwd]);
      return { ok: true };
    },
  });
  assert.equal(events.length, 2);
  assert.equal(events[0][0], 'announce');
  assert.match(events[0][1], /workspaces/);
  assert.ok(events[0][1].includes(WORKTREE));
  assert.ok(events[0][1].includes(path.join(OWNER, 'node_modules')));
  assert.deepEqual(events[1], ['install', WORKTREE]);
  assert.equal(result.ok, true);
  assert.match(result.message, /Installed dependencies/);
  assert.ok(result.message.includes(WORKTREE));
  assert.ok(result.message.includes(path.join(OWNER, 'node_modules')));
});

test('installs into the worktree when the lockfile diverges from the owning checkout', async () => {
  let installedIn = null;
  const result = await planSessionStart({
    ...inheritedFixture({ lockfiles: ['lock-v2', 'lock-v1'] }),
    installDependencies: ({ cwd }) => {
      installedIn = cwd;
      return { ok: true };
    },
  });
  assert.equal(installedIn, WORKTREE);
  assert.equal(result.ok, true);
  assert.match(result.message, /package-lock\.json differs/);
});

test('a missing worktree lockfile counts as diverged from an owning checkout that has one', async () => {
  let installed = false;
  const result = await planSessionStart({
    ...inheritedFixture(),
    readFile: fakeFiles({
      [path.join(WORKTREE, 'package.json')]: '{}',
      [path.join(OWNER, 'package-lock.json')]: 'lock-v1',
    }),
    installDependencies: () => {
      installed = true;
      return { ok: true };
    },
  });
  assert.equal(installed, true);
  assert.equal(result.ok, true);
});

test('degrades to the advisory message when another spawn holds the install lock', async () => {
  const result = await planSessionStart({
    ...inheritedFixture({ workspaces: true }),
    installDependencies: () => ({ ok: false, reason: 'lock-held' }),
  });
  assert.equal(result.ok, false);
  assert.match(result.message, /another session is already running `npm install`/);
  assert.match(result.message, /npm run setup/);
});

test('degrades to the advisory message when the install fails', async () => {
  const result = await planSessionStart({
    ...inheritedFixture({ lockfiles: ['lock-v2', 'lock-v1'] }),
    installDependencies: () => ({ ok: false, reason: 'failed', detail: 'npm error ERESOLVE' }),
  });
  assert.equal(result.ok, false);
  assert.match(result.message, /`npm install` in the worktree failed: npm error ERESOLVE/);
  assert.match(result.message, /npm run setup/);
});

test('degrades to the advisory message when the install throws', async () => {
  const result = await planSessionStart({
    ...inheritedFixture({ workspaces: true }),
    installDependencies: () => {
      throw new Error('spawn npm ENOENT');
    },
  });
  assert.equal(result.ok, false);
  assert.match(result.message, /`npm install` in the worktree failed: spawn npm ENOENT/);
  assert.match(result.message, /npm run setup/);
});

test('degrades to the advisory message when no installer is available', async () => {
  const result = await planSessionStart(inheritedFixture({ workspaces: true }));
  assert.equal(result.ok, false);
  assert.match(result.message, /workspaces/);
  assert.match(result.message, /npm run setup/);
});

test('does not install on top of a stale Node version', async () => {
  const result = await planSessionStart({
    ...inheritedFixture({ workspaces: true }),
    nodeVersion: 'v18.0.0',
    installDependencies: () => assert.fail('must not install'),
  });
  assert.equal(result.ok, false);
  assert.match(result.message, /Node 22\+ is required/);
  assert.match(result.message, /workspaces/);
});

test('dependencyOwnerRoot returns the directory above the first node_modules segment', () => {
  assert.equal(dependencyOwnerRoot('/repo/node_modules/prettier/index.cjs'), path.resolve('/repo'));
  assert.equal(
    dependencyOwnerRoot('/repo/node_modules/.pnpm/prettier@3/node_modules/prettier/index.cjs'),
    path.resolve('/repo'),
  );
  assert.equal(dependencyOwnerRoot('/somewhere/prettier.js'), null);
  assert.equal(dependencyOwnerRoot(null), null);
});
