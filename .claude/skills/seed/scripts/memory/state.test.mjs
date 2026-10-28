/* eslint-disable */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_MEMORY_STATE,
  MEMORY_LOG_GITIGNORE_ENTRY,
  MEMORY_STATES,
  addGitignoreEntry,
  formatStateFile,
  parseStateFile,
  planMemoryStateTransition,
  removeGitignoreEntry,
} from './state.mjs';

test('DEFAULT_MEMORY_STATE is inactive — the feature ships off by default', () => {
  assert.equal(DEFAULT_MEMORY_STATE, 'inactive');
});

test('formatStateFile/parseStateFile round-trip every valid state', () => {
  for (const state of MEMORY_STATES) {
    assert.equal(parseStateFile(formatStateFile(state)), state);
  }
});

test('parseStateFile returns null for missing, malformed, or unknown-state content', () => {
  assert.equal(parseStateFile(''), null);
  assert.equal(parseStateFile('not json'), null);
  assert.equal(parseStateFile('{}'), null);
  assert.equal(parseStateFile('{"state": "on"}'), null);
  assert.equal(parseStateFile('null'), null);
});

// --- planMemoryStateTransition: every cell of the settled table ---------------------------

test('active -> paused leaves the log alone (still tracked, no ignore entry)', () => {
  const plan = planMemoryStateTransition({ from: 'active', to: 'paused' });
  assert.deepEqual(plan, {
    refused: false,
    from: 'active',
    to: 'paused',
    log: 'none',
    gitignore: 'none',
  });
});

test('paused -> active leaves the log alone', () => {
  const plan = planMemoryStateTransition({ from: 'paused', to: 'active' });
  assert.deepEqual(plan, {
    refused: false,
    from: 'paused',
    to: 'active',
    log: 'none',
    gitignore: 'none',
  });
});

test('active -> inactive leaves the log committed and frozen', () => {
  const plan = planMemoryStateTransition({ from: 'active', to: 'inactive' });
  assert.deepEqual(plan, {
    refused: false,
    from: 'active',
    to: 'inactive',
    log: 'none',
    gitignore: 'none',
  });
});

test('paused -> inactive leaves the log committed and frozen', () => {
  const plan = planMemoryStateTransition({ from: 'paused', to: 'inactive' });
  assert.deepEqual(plan, {
    refused: false,
    from: 'paused',
    to: 'inactive',
    log: 'none',
    gitignore: 'none',
  });
});

test('active -> local untracks the log and adds the ignore entry', () => {
  const plan = planMemoryStateTransition({ from: 'active', to: 'local' });
  assert.deepEqual(plan, {
    refused: false,
    from: 'active',
    to: 'local',
    log: 'untrack',
    gitignore: 'add',
  });
});

test('paused -> local untracks the log and adds the ignore entry', () => {
  const plan = planMemoryStateTransition({ from: 'paused', to: 'local' });
  assert.deepEqual(plan, {
    refused: false,
    from: 'paused',
    to: 'local',
    log: 'untrack',
    gitignore: 'add',
  });
});

test('inactive -> active tracks the log (ensures it is shared) and drops any ignore entry', () => {
  const plan = planMemoryStateTransition({ from: 'inactive', to: 'active' });
  assert.deepEqual(plan, {
    refused: false,
    from: 'inactive',
    to: 'active',
    log: 'none',
    gitignore: 'none',
  });
});

test('inactive -> paused behaves the same as inactive -> active for log/ignore effects', () => {
  const plan = planMemoryStateTransition({ from: 'inactive', to: 'paused' });
  assert.deepEqual(plan, {
    refused: false,
    from: 'inactive',
    to: 'paused',
    log: 'none',
    gitignore: 'none',
  });
});

test('inactive -> local untracks the log and adds the ignore entry', () => {
  const plan = planMemoryStateTransition({ from: 'inactive', to: 'local' });
  assert.deepEqual(plan, {
    refused: false,
    from: 'inactive',
    to: 'local',
    log: 'untrack',
    gitignore: 'add',
  });
});

test('local -> active is refused without an explicit override', () => {
  const plan = planMemoryStateTransition({ from: 'local', to: 'active' });
  assert.equal(plan.refused, true);
  assert.match(plan.reason, /local -> active/);
  assert.match(plan.reason, /override/);
});

test('local -> active proceeds with override: true and re-tracks the log, dropping the ignore entry', () => {
  const plan = planMemoryStateTransition({ from: 'local', to: 'active', override: true });
  assert.deepEqual(plan, {
    refused: false,
    from: 'local',
    to: 'active',
    log: 'track',
    gitignore: 'remove',
  });
});

test('local -> paused is not guarded: re-tracks the log and drops the ignore entry', () => {
  const plan = planMemoryStateTransition({ from: 'local', to: 'paused' });
  assert.deepEqual(plan, {
    refused: false,
    from: 'local',
    to: 'paused',
    log: 'track',
    gitignore: 'remove',
  });
});

test('local -> inactive is not guarded: re-tracks the log and drops the ignore entry', () => {
  const plan = planMemoryStateTransition({ from: 'local', to: 'inactive' });
  assert.deepEqual(plan, {
    refused: false,
    from: 'local',
    to: 'inactive',
    log: 'track',
    gitignore: 'remove',
  });
});

test('every same-state transition is a no-op, including local -> local (no override needed)', () => {
  for (const state of MEMORY_STATES) {
    const plan = planMemoryStateTransition({ from: state, to: state });
    assert.deepEqual(plan, {
      refused: false,
      from: state,
      to: state,
      log: 'none',
      gitignore: 'none',
    });
  }
});

test('an unknown target state is refused with a listing of valid states', () => {
  const plan = planMemoryStateTransition({ from: 'inactive', to: 'bogus' });
  assert.equal(plan.refused, true);
  assert.match(plan.reason, /unknown target state/);
  for (const state of MEMORY_STATES) assert.match(plan.reason, new RegExp(state));
});

test('an unknown current state is refused rather than silently coerced', () => {
  const plan = planMemoryStateTransition({ from: 'bogus', to: 'active' });
  assert.equal(plan.refused, true);
  assert.match(plan.reason, /unknown current state/);
});

test('no transition in the table ever asks the shim to delete the log', () => {
  for (const from of MEMORY_STATES) {
    for (const to of MEMORY_STATES) {
      const plan = planMemoryStateTransition({ from, to, override: true });
      assert.notEqual(plan.log, 'delete');
    }
  }
});

// --- .gitignore entry editing ---------------------------------------------------------------

test('addGitignoreEntry appends the entry to existing content with a trailing newline', () => {
  const result = addGitignoreEntry('node_modules/\n', MEMORY_LOG_GITIGNORE_ENTRY);
  assert.equal(result, `node_modules/\n${MEMORY_LOG_GITIGNORE_ENTRY}\n`);
});

test('addGitignoreEntry handles empty content', () => {
  assert.equal(
    addGitignoreEntry('', MEMORY_LOG_GITIGNORE_ENTRY),
    `${MEMORY_LOG_GITIGNORE_ENTRY}\n`,
  );
});

test('addGitignoreEntry is idempotent — already-present entry is returned unchanged', () => {
  const content = `node_modules/\n${MEMORY_LOG_GITIGNORE_ENTRY}\n`;
  assert.equal(addGitignoreEntry(content, MEMORY_LOG_GITIGNORE_ENTRY), content);
});

test('addGitignoreEntry normalizes content missing a trailing newline before appending', () => {
  const result = addGitignoreEntry('node_modules/', MEMORY_LOG_GITIGNORE_ENTRY);
  assert.equal(result, `node_modules/\n${MEMORY_LOG_GITIGNORE_ENTRY}\n`);
});

test('removeGitignoreEntry drops the entry and leaves the rest untouched', () => {
  const content = `node_modules/\n${MEMORY_LOG_GITIGNORE_ENTRY}\n.env\n`;
  assert.equal(removeGitignoreEntry(content, MEMORY_LOG_GITIGNORE_ENTRY), 'node_modules/\n.env\n');
});

test('removeGitignoreEntry is idempotent — absent entry is returned unchanged', () => {
  const content = 'node_modules/\n.env\n';
  assert.equal(removeGitignoreEntry(content, MEMORY_LOG_GITIGNORE_ENTRY), content);
});

test('addGitignoreEntry then removeGitignoreEntry round-trips back to the original content', () => {
  const original = 'node_modules/\n.env\n';
  const added = addGitignoreEntry(original, MEMORY_LOG_GITIGNORE_ENTRY);
  assert.equal(removeGitignoreEntry(added, MEMORY_LOG_GITIGNORE_ENTRY), original);
});
