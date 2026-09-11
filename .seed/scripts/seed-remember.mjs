#!/usr/bin/env node
// Seedling's, overwritten on every apply -- local edits are lost. Project changes go to CLAUDE.md.
// The agent-memory log's single write path's I/O shim — invoked by the `skills/remember/SKILL.md`
// skill, never called by the log's own tooling. Thin on purpose: every decision here (schema shape,
// guardrail detectors) is imported from ticket 11's pure module
// (`.seed/scripts/lib/seed-memory-validate.mjs`) and ticket 10's pure module
// (`.seed/scripts/lib/seed-memory-state.mjs`) — this file only sequences them and does the actual
// file I/O. See .seed/issues/agent-memory/spec.md's "Write path" for the settled append order this
// implements: resolve state -> guardrail scan -> schema-shape check -> append.
//
// Entry input arrives as a JSON file (`--file <path>`), never as command-line arguments: `npm run
// <script> -- <args>` mangles a multi-word value at the shell layer and truncates silently at the
// first newline on Windows -- the exact trap .seed/agents/docs/issue-tracker.md documents for
// `seed-close.mjs`'s `--note-file`, and a real memory entry's `content` routinely has both.
import { existsSync, mkdirSync, readFileSync, appendFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import path from 'node:path';
import { MEMORY_DIR, MEMORY_LOG_PATH, readMemoryState } from './lib/seed-memory-state.mjs';
import {
  ALLOW_PRAGMA,
  guardrailScanText,
  scanForSecrets,
  validateRecordSchema,
} from './lib/seed-memory-validate.mjs';
import { repoRoot } from './lib/seed-git.mjs';

const USAGE = 'Usage: node .seed/scripts/seed-remember.mjs --file <path-to-entry.json>';

function fail(message) {
  console.error(message);
  process.exitCode = 1;
}

function parseArgs(argv) {
  const fileIndex = argv.indexOf('--file');
  if (fileIndex === -1 || argv[fileIndex + 1] === undefined) return { error: USAGE };
  return { filePath: argv[fileIndex + 1] };
}

// Reads and parses the caller's entry file. Never throws — every failure mode becomes a
// `{ error }` the caller reports and exits on, so `main` stays a straight line.
function readEntry(filePath) {
  if (!existsSync(filePath)) return { error: `${filePath}: no such file (--file)` };

  let parsed;
  try {
    // The BOM strip is Windows ergonomics: PowerShell 5.1's `Out-File -Encoding utf8` prefixes
    // one, and `JSON.parse` rejects it — so the most natural way to produce the entry file on
    // this repo's own platform would otherwise always fail.
    parsed = JSON.parse(readFileSync(filePath, 'utf8').replace(/^\uFEFF/, ''));
  } catch (error) {
    return { error: `${filePath}: not valid JSON (--file) — ${error.message}` };
  }
  if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { error: `${filePath}: JSON root must be an object (--file)` };
  }
  return { entry: parsed };
}

function main() {
  const { filePath, error: usageError } = parseArgs(process.argv.slice(2));
  if (usageError) return fail(usageError);

  const { entry, error: readError } = readEntry(filePath);
  if (readError) return fail(readError);

  const root = repoRoot(process.cwd());
  if (!root) return fail('not a git repository — seed-remember writes into a tracked repo');

  // 1. Resolve state — suppressed on `paused`/`inactive`, per spec "Write path". The skill
  // already checks this before assembling an entry, but re-checking here (rather than trusting
  // the caller) is what actually enforces it: this script is the single write path, so it has to
  // hold the line on its own, not rely on every future caller remembering to check first.
  const state = readMemoryState(root);
  if (state === 'paused' || state === 'inactive') {
    return fail(
      `refusing to write: agent-memory is "${state}". Nothing was written to ${MEMORY_LOG_PATH}. ` +
        'Enable it first with `npm run seed:memory-state -- active` (or `-- local`).',
    );
  }

  // The script generates `id`/`ts` itself (never trusts a caller-supplied value for either) —
  // spec "Schema & taxonomy" names both as script-generated, not author-supplied. Deleting from a
  // shallow copy rather than destructuring the two away mirrors `guardrailScanText`'s own
  // `{ ...record }` + `delete` idiom in ticket 11's module.
  const rest = { ...entry };
  delete rest.id;
  delete rest.ts;
  const record = { id: randomUUID(), ts: new Date().toISOString(), ...rest };

  // 2. Guardrail scan — runs even in `local` state (an on-disk leak is still a leak), and before
  // the schema check per the settled append order, since it's the cheaper, earlier gate. Mirrors
  // exactly the pragma-then-scan composition `validateLine` (ticket 11) uses, built from the same
  // exported primitives rather than a second copy of that logic.
  const pragmaPresent = JSON.stringify(record).includes(ALLOW_PRAGMA);
  if (!pragmaPresent) {
    const scanResult = scanForSecrets(guardrailScanText(record));
    if (scanResult.hit) {
      return fail(
        `blocked: credential-shaped content detected (${scanResult.detector} detector). Nothing ` +
          `was written to ${MEMORY_LOG_PATH}.\nThis is never applied automatically — redact the ` +
          `flagged content and retry, or if this is a confirmed false positive add ` +
          `"${ALLOW_PRAGMA}" to the entry's content and retry.`,
      );
    }
  }

  // 3. Schema-shape check — the same pure rule the Stop gate runs, so a record accepted here
  // can't fail the gate later.
  const schemaResult = validateRecordSchema(record);
  if (!schemaResult.valid) {
    return fail(`blocked: ${schemaResult.reason}. Nothing was written to ${MEMORY_LOG_PATH}.`);
  }

  // 4. Append — creating `.seed/memory/` and the log file itself the first time anything is
  // written (the feature ships with neither present).
  const memoryDir = path.join(root, MEMORY_DIR);
  if (!existsSync(memoryDir)) mkdirSync(memoryDir, { recursive: true });
  appendFileSync(path.join(root, MEMORY_LOG_PATH), JSON.stringify(record) + '\n');

  console.log(`Appended ${record.type} ${record.id} to ${MEMORY_LOG_PATH}`);
  if (record.feature) console.log(`  feature: ${record.feature}`);
}

main();
