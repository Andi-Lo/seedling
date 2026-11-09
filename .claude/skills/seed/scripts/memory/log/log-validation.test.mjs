/* eslint-disable */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import {
  ALLOW_PRAGMA,
  CONTROL_TYPES,
  GLOBAL_FEATURE,
  LESSON_LABELS,
  LESSON_TYPES,
  MAX_CONTENT_LENGTH,
  RECORD_TYPES,
  guardrailScanText,
  missingLessonLabel,
  parseAllowlist,
  scanForSecrets,
  validateLine,
  validateLog,
  validateRecordSchema,
} from './log-validation.mjs';

// Wraps a phrase in the lesson shape, so a test about something else carries valid content.
function shaped(phrase) {
  return `When: running the script. Do: ${phrase}. Check: the output says so. Because: it costs an hour.`;
}

function lesson(overrides = {}) {
  return {
    id: randomUUID(),
    ts: '2026-08-27T12:00:00.000Z',
    type: 'mistake',
    content: shaped('check the flag before running the destructive script'),
    feature: 'agent-memory',
    ...overrides,
  };
}

// Control records carry `supersedes` instead of the lesson-only fields, so they get their own
// builder rather than borrowing `lesson()`'s now-required `feature`.
function control(overrides = {}) {
  return {
    id: randomUUID(),
    ts: '2026-08-27T12:00:00.000Z',
    type: 'supersede',
    content: shaped('apply the corrected lesson'),
    supersedes: randomUUID(),
    ...overrides,
  };
}

function line(record) {
  return JSON.stringify(record);
}

// --- Schema: clean records -------------------------------------------------------------------

test('every lesson type validates with just id/ts/type/content/feature', () => {
  for (const type of LESSON_TYPES) {
    const result = validateRecordSchema(lesson({ type }));
    assert.deepEqual(result, { valid: true });
  }
});

test('a lesson record with no feature is rejected', () => {
  const record = lesson();
  delete record.feature;

  const result = validateRecordSchema(record);
  assert.equal(result.valid, false);
  assert.match(result.reason, /"feature"/);
});

test('a lesson record with an empty feature is rejected', () => {
  const result = validateRecordSchema(lesson({ feature: '   ' }));
  assert.equal(result.valid, false);
  assert.match(result.reason, /"feature"/);
});

test('a lesson record tagged with the global feature validates', () => {
  assert.deepEqual(validateRecordSchema(lesson({ feature: GLOBAL_FEATURE })), { valid: true });
});

test('a control record still validates without a feature', () => {
  for (const type of CONTROL_TYPES) {
    const record = control({
      type,
      content: type === 'tombstone' ? undefined : shaped('apply the correction'),
    });
    assert.deepEqual(validateRecordSchema(record), { valid: true }, type);
  }
});

test('a lesson record may carry feature/tags/session', () => {
  const result = validateRecordSchema(
    lesson({ feature: 'agent-memory', tags: ['git', 'merge'], session: 'abc123' }),
  );
  assert.deepEqual(result, { valid: true });
});

test('supersede requires content and supersedes, and validates clean', () => {
  const result = validateRecordSchema(
    control({ type: 'supersede', supersedes: randomUUID(), content: shaped('apply it') }),
  );
  assert.deepEqual(result, { valid: true });
});

test('tombstone validates with no content at all', () => {
  const record = {
    id: randomUUID(),
    ts: '2026-08-27T12:00:00.000Z',
    type: 'tombstone',
    supersedes: randomUUID(),
  };
  assert.deepEqual(validateRecordSchema(record), { valid: true });
});

test('tombstone may carry a reason', () => {
  const record = {
    id: randomUUID(),
    ts: '2026-08-27T12:00:00.000Z',
    type: 'tombstone',
    supersedes: randomUUID(),
    reason: 'fixed upstream',
  };
  assert.deepEqual(validateRecordSchema(record), { valid: true });
});

test('a lesson or supersede may carry paths, an empty array included', () => {
  assert.deepEqual(validateRecordSchema(lesson({ paths: ['scripts/lib/*.mjs'] })), {
    valid: true,
  });
  assert.deepEqual(validateRecordSchema(control({ paths: ['docs/**'] })), { valid: true });
  assert.deepEqual(validateRecordSchema(control({ paths: [] })), { valid: true });
});

test('paths must be an array of non-empty strings, and never on a tombstone', () => {
  for (const paths of ['docs/**', [''], ['  '], [3], null]) {
    const result = validateRecordSchema(lesson({ paths }));
    assert.equal(result.valid, false, JSON.stringify(paths));
    assert.match(result.reason, /"paths" must be an array of non-empty/);
  }
  const tombstone = {
    id: randomUUID(),
    ts: '2026-08-27T12:00:00.000Z',
    type: 'tombstone',
    supersedes: randomUUID(),
    paths: ['docs/**'],
  };
  assert.match(validateRecordSchema(tombstone).reason, /"paths" is not valid on a "tombstone"/);
});

// --- Schema: violations ------------------------------------------------------------------------

test('content at the length limit validates', () => {
  const base = shaped('pad');
  const atLimit = base + 'x'.repeat(MAX_CONTENT_LENGTH - base.length);
  assert.equal(validateRecordSchema(lesson({ content: atLimit })).valid, true);
  assert.equal(validateRecordSchema(control({ content: atLimit })).valid, true);
});

test('lesson or supersede content over the length limit fails, naming the limit and the length', () => {
  const over = 'x'.repeat(MAX_CONTENT_LENGTH + 1);
  for (const record of [lesson({ content: over }), control({ content: over })]) {
    const result = validateRecordSchema(record);
    assert.equal(result.valid, false);
    assert.match(result.reason, new RegExp(`${MAX_CONTENT_LENGTH + 1} characters`));
    assert.match(result.reason, new RegExp(`limit of ${MAX_CONTENT_LENGTH}`));
  }
});

test("a tombstone's reason is not capped", () => {
  const record = control({ type: 'tombstone', reason: 'x'.repeat(MAX_CONTENT_LENGTH * 2) });
  delete record.content;
  assert.equal(validateRecordSchema(record).valid, true);
});

test('validateLog rejects a hand-appended line whose content is over the limit', () => {
  const line = JSON.stringify(lesson({ content: 'x'.repeat(MAX_CONTENT_LENGTH + 1) }));
  assert.equal(validateLog(line).valid, false);
});

// --- Schema: the lesson shape -----------------------------------------------------------------

test('content with the four labels in order, each followed by text, has the shape', () => {
  assert.equal(missingLessonLabel('When: a. Do: b. Check: c. Because: d.'), null);
});

test('the shape check names the first missing label', () => {
  assert.equal(missingLessonLabel('Trigger: a. Lesson: b. Correction: c.'), 'When');
  assert.equal(missingLessonLabel('When: a. Check: c. Because: d.'), 'Do');
  assert.equal(missingLessonLabel('When: a. Do: b. Because: d.'), 'Check');
  assert.equal(missingLessonLabel('When: a. Do: b. Check: c.'), 'Because');
});

test('a label out of order or with no text after it fails', () => {
  assert.equal(missingLessonLabel('Do: b. When: a. Check: c. Because: d.'), 'Do');
  assert.equal(missingLessonLabel('When: Do: b. Check: c. Because: d.'), 'When');
  assert.equal(missingLessonLabel('When: a. Do: b. Check: c. Because:  '), 'Because');
});

test('a label inside a word does not count', () => {
  assert.equal(missingLessonLabel('When: a. Undo: b. Check: c. Because: d.'), 'Do');
});

test('a lesson or supersede without the shape fails, naming the missing label', () => {
  for (const record of [
    lesson({ content: 'Trigger: a. Lesson: b.' }),
    control({ content: 'When: a. Do: b.' }),
  ]) {
    const result = validateRecordSchema(record);
    assert.equal(result.valid, false);
    assert.match(result.reason, new RegExp(LESSON_LABELS.join(' / ')));
  }
  assert.match(
    validateRecordSchema(lesson({ content: 'When: a. Do: b.' })).reason,
    /"Check:" is missing/,
  );
});

test('a tombstone needs no shape', () => {
  const record = control({ type: 'tombstone', content: undefined, reason: 'no longer true' });
  assert.equal(validateRecordSchema(record).valid, true);
});

test('with writeRules off, a legacy-shaped or over-long lesson validates', () => {
  const legacy = lesson({
    content: `Trigger: a. Lesson: b. Correction: ${'x'.repeat(MAX_CONTENT_LENGTH)}`,
  });
  assert.equal(validateRecordSchema(legacy).valid, false);
  assert.equal(validateRecordSchema(legacy, { writeRules: false }).valid, true);
  assert.equal(validateLine(line(legacy), { writeRules: false }).valid, true);
});

test('missing id fails', () => {
  const record = lesson();
  delete record.id;
  const result = validateRecordSchema(record);
  assert.equal(result.valid, false);
  assert.match(result.reason, /"id"/);
});

test('missing ts fails', () => {
  const record = lesson();
  delete record.ts;
  const result = validateRecordSchema(record);
  assert.equal(result.valid, false);
  assert.match(result.reason, /"ts"/);
});

test('a non-UTC ts (offset instead of Z) fails', () => {
  const result = validateRecordSchema(lesson({ ts: '2026-08-27T12:00:00+02:00' }));
  assert.equal(result.valid, false);
  assert.match(result.reason, /"ts"/);
});

test('bad type value fails and lists the valid enum', () => {
  const result = validateRecordSchema(lesson({ type: 'observation' }));
  assert.equal(result.valid, false);
  assert.match(result.reason, /invalid "type"/);
  for (const type of RECORD_TYPES) assert.match(result.reason, new RegExp(type));
});

test('missing type fails', () => {
  const record = lesson();
  delete record.type;
  const result = validateRecordSchema(record);
  assert.equal(result.valid, false);
  assert.match(result.reason, /invalid "type"/);
});

test('a lesson type missing content fails', () => {
  const record = lesson();
  delete record.content;
  const result = validateRecordSchema(record);
  assert.equal(result.valid, false);
  assert.match(result.reason, /"content"/);
});

test('supersede missing content fails (content is required except on tombstone)', () => {
  const record = {
    id: randomUUID(),
    ts: '2026-08-27T12:00:00.000Z',
    type: 'supersede',
    supersedes: randomUUID(),
  };
  const result = validateRecordSchema(record);
  assert.equal(result.valid, false);
  assert.match(result.reason, /"content"/);
});

test('a control record (supersede) missing supersedes fails', () => {
  const record = control({ type: 'supersede' });
  delete record.supersedes;

  const result = validateRecordSchema(record);
  assert.equal(result.valid, false);
  assert.match(result.reason, /"supersedes"/);
});

test('a control record (tombstone) missing supersedes fails', () => {
  const record = { id: randomUUID(), ts: '2026-08-27T12:00:00.000Z', type: 'tombstone' };
  const result = validateRecordSchema(record);
  assert.equal(result.valid, false);
  assert.match(result.reason, /"supersedes"/);
});

test('a lesson record carrying supersedes fails', () => {
  const result = validateRecordSchema(lesson({ supersedes: randomUUID() }));
  assert.equal(result.valid, false);
  assert.match(result.reason, /"supersedes"/);
});

test('a non-tombstone control record carrying reason fails', () => {
  const result = validateRecordSchema(
    control({ type: 'supersede', supersedes: randomUUID(), reason: 'no' }),
  );
  assert.equal(result.valid, false);
  assert.match(result.reason, /"reason"/);
});

test('a lesson record carrying reason fails', () => {
  const result = validateRecordSchema(lesson({ reason: 'no' }));
  assert.equal(result.valid, false);
  assert.match(result.reason, /"reason"/);
});

test('a control record carrying feature/tags/session fails', () => {
  const result = validateRecordSchema(
    control({ type: 'supersede', supersedes: randomUUID(), feature: 'agent-memory' }),
  );
  assert.equal(result.valid, false);
  assert.match(result.reason, /lesson-only field/);
});

test('tags must be an array of strings', () => {
  const result = validateRecordSchema(lesson({ tags: 'not-an-array' }));
  assert.equal(result.valid, false);
  assert.match(result.reason, /"tags"/);
});

test('a non-object record (array, string, null) fails', () => {
  assert.equal(validateRecordSchema(null).valid, false);
  assert.equal(validateRecordSchema('hello').valid, false);
  assert.equal(validateRecordSchema([1, 2, 3]).valid, false);
});

// --- Per-line validation: malformed JSON, cross-line references --------------------------------

test('validateLine rejects malformed JSON without naming a schema reason', () => {
  const result = validateLine('{not valid json');
  assert.deepEqual(result, { valid: false, reason: 'malformed JSON line' });
});

test('validateLine accepts a clean lesson line', () => {
  assert.deepEqual(validateLine(line(lesson())), { valid: true });
});

test('a blank line is valid (skipped, not an error)', () => {
  assert.deepEqual(validateLine(''), { valid: true });
  assert.deepEqual(validateLine('   '), { valid: true });
});

test('a supersede/tombstone referencing an id absent from this file is NOT an error', () => {
  // The target may legitimately live on another branch a `union` merge hasn't landed here yet.
  const result = validateLine(
    line(control({ type: 'tombstone', supersedes: randomUUID(), content: undefined })),
  );
  assert.deepEqual(result, { valid: true });
});

// --- Guardrail: fixed-shape secrets --------------------------------------------------------------

test('clean prose content passes the guardrail', () => {
  const text = guardrailScanText(lesson({ content: 'ran npm install before checking .nvmrc' }));
  assert.deepEqual(scanForSecrets(text), { hit: false });
});

test('a file path in content does not trip the guardrail', () => {
  const text = guardrailScanText(
    lesson({
      content:
        'the fix lives in .claude/skills/seed/scripts/memory/log/log-validation.mjs, see the export',
    }),
  );
  assert.deepEqual(scanForSecrets(text), { hit: false });
});

test('a UUID in content (or supersedes) does not trip the guardrail', () => {
  const text = guardrailScanText(
    control({
      type: 'supersede',
      supersedes: randomUUID(),
      content: `see ${randomUUID()} for context`,
    }),
  );
  assert.deepEqual(scanForSecrets(text), { hit: false });
});

test('the record id itself never trips the guardrail, however entropy-shaped', () => {
  // The id is excluded from the scanned text outright, so this holds regardless of its value.
  const text = guardrailScanText(lesson({ id: randomUUID(), content: 'ordinary content' }));
  assert.deepEqual(scanForSecrets(text), { hit: false });
});

test('an AWS access key ID blocks with the right detector name', () => {
  const text = guardrailScanText(lesson({ content: 'used key AKIAABCDEFGHIJKLMNOP by mistake' }));
  assert.deepEqual(scanForSecrets(text), { hit: true, detector: 'AWS access key ID' });
});

test('an Anthropic-style sk-ant- key blocks as "Anthropic API key", not the generic sk- detector', () => {
  const text = guardrailScanText(
    lesson({ content: 'leaked sk-ant-api03-abcdefghijklmnopqrstuvwxyz0123456789 in a log line' }),
  );
  assert.deepEqual(scanForSecrets(text), { hit: true, detector: 'Anthropic API key' });
});

test('an OpenAI-style sk- key blocks', () => {
  const text = guardrailScanText(
    lesson({ content: 'found sk-abcdefghijklmnopqrstuvwxyz0123456789 hardcoded' }),
  );
  assert.deepEqual(scanForSecrets(text), { hit: true, detector: 'OpenAI-style API key' });
});

test('a classic GitHub PAT (ghp_) blocks', () => {
  const text = guardrailScanText(
    lesson({ content: 'token was ghp_' + 'a'.repeat(36) + ' in the commit' }),
  );
  assert.deepEqual(scanForSecrets(text), { hit: true, detector: 'GitHub personal access token' });
});

test('a fine-grained GitHub PAT (github_pat_) blocks', () => {
  const text = guardrailScanText(
    lesson({ content: 'token was github_pat_' + 'a1B2c3'.repeat(6) + ' in the commit' }),
  );
  assert.deepEqual(scanForSecrets(text), { hit: true, detector: 'GitHub fine-grained token' });
});

test('a Slack bot token (xoxb-) blocks', () => {
  const text = guardrailScanText(
    lesson({ content: 'slack token xoxb-1234567890-abcdefghijklmnop leaked in a screenshot' }),
  );
  assert.deepEqual(scanForSecrets(text), { hit: true, detector: 'Slack token' });
});

test('a Google API key (AIza...) blocks', () => {
  const text = guardrailScanText(
    lesson({ content: 'key AIzaSyDaGmWKa4JsXZ-HjGw7ISLan_M2gySA5wg was exposed' }),
  );
  assert.deepEqual(scanForSecrets(text), { hit: true, detector: 'Google API key' });
});

test('a PEM private key block blocks', () => {
  const text = guardrailScanText(
    lesson({
      content: '-----BEGIN RSA PRIVATE KEY-----\nMIIEow...\n-----END RSA PRIVATE KEY-----',
    }),
  );
  assert.deepEqual(scanForSecrets(text), { hit: true, detector: 'PEM private key block' });
});

test('a JWT (three base64url segments starting eyJ) blocks', () => {
  const jwt =
    'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.dozjgNryP4J3jVmNHl0w5N_XgL0n3I9PlFUP0THsR8U';
  const text = guardrailScanText(lesson({ content: `bearer token: ${jwt}` }));
  assert.deepEqual(scanForSecrets(text), { hit: true, detector: 'JWT' });
});

test('a long random high-entropy token blocks even with no fixed provider shape', () => {
  const token = randomBytes(32).toString('base64url'); // ~43 chars, mixed-case + digits, no "/"
  const text = guardrailScanText(
    lesson({ content: `stumbled on stray token ${token} in an env file` }),
  );
  assert.deepEqual(scanForSecrets(text), { hit: true, detector: 'high-entropy string' });
});

test('a plain hex string (e.g. a git SHA) does not trip the entropy detector', () => {
  const sha = 'a'.repeat(1) + '1b2c3d4e5f6789012345678901234567890abcd'; // 40-char lowercase hex
  const text = guardrailScanText(lesson({ content: `see commit ${sha} for the root cause` }));
  assert.deepEqual(scanForSecrets(text), { hit: false });
});

// --- Guardrail escape hatch: allow-pragma and allowlist -----------------------------------------

test('the allow-pragma in content lets an otherwise-blocked line through', () => {
  const record = lesson({
    content: shaped(`AKIAABCDEFGHIJKLMNOP is a fake example, not real — ${ALLOW_PRAGMA}`),
  });
  assert.deepEqual(validateLine(line(record)), { valid: true });
});

test('without the pragma, the same content is blocked', () => {
  const record = lesson({ content: shaped('AKIAABCDEFGHIJKLMNOP is a fake example, not real') });
  const result = validateLine(line(record));
  assert.equal(result.valid, false);
  assert.match(result.reason, /guardrail/);
});

test('an id listed in the allowlist lets an otherwise-blocked line through', () => {
  const record = lesson({ content: shaped('AKIAABCDEFGHIJKLMNOP appears here on purpose') });
  const allowlist = { ids: [record.id] };
  assert.deepEqual(validateLine(line(record), { allowlist }), { valid: true });
});

test('an allowlist entry for a different id does not suppress the block', () => {
  const record = lesson({ content: shaped('AKIAABCDEFGHIJKLMNOP appears here') });
  const allowlist = { ids: [randomUUID()] };
  const result = validateLine(line(record), { allowlist });
  assert.equal(result.valid, false);
});

test('parseAllowlist reads a well-formed allowlist file', () => {
  const id = randomUUID();
  assert.deepEqual(parseAllowlist(JSON.stringify({ ids: [id] })), { ids: [id] });
});

test('parseAllowlist tolerates missing/malformed/oddly-shaped content as empty', () => {
  assert.deepEqual(parseAllowlist(''), { ids: [] });
  assert.deepEqual(parseAllowlist('not json'), { ids: [] });
  assert.deepEqual(parseAllowlist('{}'), { ids: [] });
  assert.deepEqual(parseAllowlist('{"ids": "not-an-array"}'), { ids: [] });
  assert.deepEqual(parseAllowlist('null'), { ids: [] });
});

test('parseAllowlist drops non-string entries rather than failing the whole file', () => {
  const id = randomUUID();
  assert.deepEqual(parseAllowlist(JSON.stringify({ ids: [id, 42, null] })), { ids: [id] });
});

// --- validateLog: whole-log behavior -------------------------------------------------------------

test('validateLog on a clean multi-line log passes with a matching line count', () => {
  const lines = [lesson(), lesson({ type: 'gotcha' }), lesson({ type: 'recipe' })].map(line);
  const result = validateLog(lines.join('\n'));
  assert.equal(result.valid, true);
  assert.equal(result.lineCount, 3);
  assert.equal(result.invalid.length, 0);
});

test('validateLog reports each invalid line with its position and reason, independent of the rest', () => {
  const good = line(lesson());
  const badSchema = line(lesson({ type: 'bogus' }));
  const badSecret = line(lesson({ content: shaped('AKIAABCDEFGHIJKLMNOP leaked') }));
  const result = validateLog([good, badSchema, badSecret].join('\n'));

  assert.equal(result.valid, false);
  assert.equal(result.lineCount, 3);
  assert.equal(result.invalid.length, 2);
  assert.deepEqual(
    result.invalid.map((r) => r.line),
    [2, 3],
  );
});

test('validateLog accepts an array of lines as well as a joined string', () => {
  const lines = [lesson(), lesson()].map(line);
  assert.deepEqual(validateLog(lines), validateLog(lines.join('\n')));
});

test('validateLog is immune to line order — a scrambled (union-merged) log validates the same', () => {
  const a = line(lesson({ content: shaped('first lesson') }));
  const b = line(lesson({ content: shaped('second lesson') }));
  const c = line(lesson({ type: 'gotcha', content: shaped('third lesson') }));

  const forward = validateLog([a, b, c].join('\n'));
  const scrambled = validateLog([c, a, b].join('\n'));

  assert.equal(forward.valid, true);
  assert.equal(scrambled.valid, true);
  assert.equal(forward.lineCount, scrambled.lineCount);
});

test('validateLog skips blank lines without counting them', () => {
  const result = validateLog(`${line(lesson())}\n\n${line(lesson())}\n`);
  assert.equal(result.lineCount, 2);
  assert.equal(result.valid, true);
});

test('validateLog no-ops cleanly on an empty log', () => {
  const result = validateLog('');
  assert.equal(result.valid, true);
  assert.equal(result.lineCount, 0);
});
