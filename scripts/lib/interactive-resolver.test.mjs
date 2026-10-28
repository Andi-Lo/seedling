import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  parseAnswer,
  promptResolve,
  diffText,
  createInteractiveResolver,
} from './interactive-resolver.mjs';

test('parseAnswer accepts the letter or the full word, case-insensitively', () => {
  assert.equal(parseAnswer('o'), 'overwrite');
  assert.equal(parseAnswer('Overwrite'), 'overwrite');
  assert.equal(parseAnswer('k'), 'keep');
  assert.equal(parseAnswer('KEEP'), 'keep');
  assert.equal(parseAnswer('d'), 'diff');
  assert.equal(parseAnswer('  diff  '), 'diff');
  assert.equal(parseAnswer('r'), 'resolved');
  assert.equal(parseAnswer('Resolved'), 'resolved');
});

test('promptResolve offers resolved for a conflict entry and returns it on r', async () => {
  const answers = ['r', 'k'];
  const asked = [];
  const choice = await promptResolve(
    { path: 'a.md', outcome: 'conflict' },
    {
      ask: async (prompt) => {
        asked.push(prompt);
        return answers.shift();
      },
      printDiff: () => {},
    },
  );
  assert.equal(choice, 'resolved');
  assert.match(asked[0], /\[r\]esolved/);
});

test('promptResolve re-asks on r for a non-conflict entry, without offering resolved', async () => {
  const answers = ['r', 'k'];
  const asked = [];
  const choice = await promptResolve(
    { path: 'hook.mjs', outcome: 'collision' },
    {
      ask: async (prompt) => {
        asked.push(prompt);
        return answers.shift();
      },
      printDiff: () => {},
    },
  );
  assert.equal(choice, 'keep');
  assert.equal(asked.length, 2);
  assert.doesNotMatch(asked[0], /resolved/);
});

test('parseAnswer returns null for anything else', () => {
  assert.equal(parseAnswer('yes'), null);
  assert.equal(parseAnswer(''), null);
});

test('promptResolve returns the first overwrite/keep answer without calling printDiff', async () => {
  const answers = ['k'];
  const printDiff = () => assert.fail('printDiff should not be called');
  const choice = await promptResolve(
    { path: 'a.md' },
    { ask: async () => answers.shift(), printDiff },
  );
  assert.equal(choice, 'keep');
});

test("promptResolve's diff choice prints the diff and re-asks instead of returning", async () => {
  const answers = ['d', 'o'];
  let diffCalls = 0;
  const entry = { path: 'a.md' };
  const choice = await promptResolve(entry, {
    ask: async () => answers.shift(),
    printDiff: (e) => {
      diffCalls++;
      assert.equal(e, entry);
    },
  });
  assert.equal(choice, 'overwrite');
  assert.equal(diffCalls, 1);
});

test('promptResolve re-asks on an unrecognized answer instead of throwing', async () => {
  const answers = ['banana', 'o'];
  const choice = await promptResolve(
    { path: 'a.md' },
    { ask: async () => answers.shift(), printDiff: () => {} },
  );
  assert.equal(choice, 'overwrite');
  assert.equal(answers.length, 0);
});

test('diffText renders a unified diff of local against incoming, labeled yours/incoming', () => {
  const entry = {
    path: 'doc.md',
    localContent: Buffer.from('alpha\nbeta\n'),
    incomingContent: Buffer.from('alpha\ngamma\n'),
  };
  const diff = diffText(entry);
  assert.match(diff, /--- doc\.md \(yours\)/);
  assert.match(diff, /\+\+\+ doc\.md \(incoming\)/);
  assert.match(diff, /-beta/);
  assert.match(diff, /\+gamma/);
});

test('createInteractiveResolver wires ask and write into promptResolve/diffText for one call', async () => {
  const asked = [];
  const written = [];
  const resolve = createInteractiveResolver({
    ask: async (prompt) => {
      asked.push(prompt);
      return asked.length === 1 ? 'd' : 'k';
    },
    write: (text) => written.push(text),
  });

  const decision = await resolve({
    path: 'doc.md',
    localContent: Buffer.from('a\n'),
    incomingContent: Buffer.from('b\n'),
  });

  assert.equal(decision, 'keep');
  assert.equal(asked.length, 2);
  assert.equal(written.length, 1);
  assert.match(written[0], /--- doc\.md \(yours\)/);
});
